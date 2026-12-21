using System;
using System.Collections.Generic;
using UnityEngine;

// Native handling test. Same centerline, units and fixed tick as the LAN preview.
public sealed partial class NitroDrive : MonoBehaviour
{
    [Serializable]
    class Track
    {
        public float length = 0;
        public Vector3[] samples = Array.Empty<Vector3>();
    }
    public TextAsset trackData;
    public Shader lit;
    public GameObject[] levels;
    Track path;
    Camera chase;
    Transform car;
    readonly List<(Transform part, Quaternion rest, bool front, Vector3 origin)> wheels = new();
    readonly List<(Transform part, Quaternion rest, Vector3 pos)> turrets = new();
    float spin, gunAngle, recoil;
    void Articulate(float dt)
    {
        spin = Mathf.Repeat(spin + speed * dt / .56f * Mathf.Rad2Deg, 360);
        foreach (var w in wheels)
        {
            var frame = car.rotation * Quaternion.Euler(0, w.front ? steer * 18 : 0, 0) * Quaternion.Euler(spin, 0, 0);
            var hub = car.TransformPoint(w.origin);
            if (playing && height < .15f)
                hub.y = car.position.y - bounce + w.origin.y;
            if (playing)
                hub.y += travel[(w.front ? 2 : 0) + (w.origin.x > 0 ? 1 : 0)];
            w.part.position = hub;
            w.part.rotation = frame * w.rest;
        }
        var aim = Quaternion.Euler(0, manualAim, 0) * Vector3.forward;
        gunAngle = Mathf.LerpAngle(gunAngle, Mathf.Atan2(aim.x, aim.z) * Mathf.Rad2Deg, dt * 16);
        recoil = Mathf.MoveTowards(recoil, 0, dt * .97f);
        foreach (var turret in turrets)
        {
            var orientation = car.rotation * Quaternion.Euler(0, gunAngle, 0);
            turret.part.rotation = orientation * turret.rest;
            turret.part.position = car.TransformPoint(turret.pos) - orientation * Vector3.forward * recoil;
        }
    }
    readonly Dictionary<string, Material> palette = new();
    float speed, lane, slide, distance, steer, input, fuel = 100;
    bool nitro, brake, drift;

    Material Surface(string key, Color tint, float metal = 0)
    {
        if (palette.TryGetValue(key, out var prior))
            return prior;
        var m = new Material(lit) { color = tint, name = key, enableInstancing = true };
        m.SetFloat("_Metallic", metal);
        m.SetFloat("_Smoothness", metal > 0 ? .65f : .22f);
        if (key == "Plasma" || key == "Tail" || key == "Ice")
        {
            m.EnableKeyword("_EMISSION");
            m.SetColor("_EmissionColor", tint * 2);
        }
        if (key == "Smoked")
        {
            m.shader = stages[0].shader;
            m.SetFloat("_Glass", 1);
            m.SetFloat("_Light", 0);
            m.SetFloat("_Write", 0);
            m.renderQueue = 3000;
            m.SetColor("_Tint", new Color(.013f, .042f, .08f, .38f));
        }
        if (key == "Tangerine" || key == "Pulse" || key == "Acid" || key.StartsWith("Rival"))
        {
            m.shader = stages[0].shader;
            m.SetFloat("_Paint", key.StartsWith("Rival") ? 1 : 2);
            m.SetColor("_Tint", tint);
        }
        palette.Add(key, m);
        return m;
    }
    void Start()
    {
        Application.targetFrameRate = 60;
        Time.fixedDeltaTime = 1f / 60;
        path = JsonUtility.FromJson<Track>(trackData.text);
        chase = Camera.main;
        car = new GameObject("Havoc").transform;
        var lods = new LOD[levels.Length];
        for (int i = 0; i < levels.Length; i++)
        {
            var model = Instantiate(levels[i], car);
            // Orient using physical axles, independent of FBX forward convention.
            var front = Vector3.zero;
            var rear = Vector3.zero;
            foreach (var part in model.GetComponentsInChildren<Transform>())
            {
                if (part.name.StartsWith("Front"))
                    front += part.position * .5f;
                else if (part.name.StartsWith("Rear"))
                    rear += part.position * .5f;
                else
                    continue;
            }
            model.transform.rotation =
                Quaternion.FromToRotation((front - rear).normalized, Vector3.forward) * model.transform.rotation;
            model.transform.localScale *= 2.86f / Mathf.Max(.001f, (front - rear).magnitude);
            foreach (var part in model.GetComponentsInChildren<Transform>())
            {
                if (part.name.StartsWith("Front") || part.name.StartsWith("Rear"))
                    wheels.Add((part, part.rotation, part.name.StartsWith("Front"), part.position));
                if (part.name == "Turret")
                    turrets.Add((part, part.rotation, part.position));
            }
            var renderers = model.GetComponentsInChildren<Renderer>();
            foreach (var r in renderers)
            {
                var mats = r.sharedMaterials;
                for (int k = 0; k < mats.Length; k++)
                {
                    var original = mats[k];
                    if (!original)
                        continue;
                    var name = original.name;
                    mats[k] = Surface(name, original.color, name == "Rubber" || name == "Tread" ? 0 : .4f);
                }
                r.sharedMaterials = mats;
            }
            lods[i] = new LOD(new[] { .29f, .1f, .005f }[i], renderers);
        }
        var group = car.gameObject.AddComponent<LODGroup>();
        group.SetLODs(lods);
        group.RecalculateBounds();
        SetupWorld();
    }
    Vector3 Sample(float d)
    {
        float index = Mathf.Repeat(d, path.length) * path.samples.Length / path.length;
        int i = (int)index;
        return Vector3.Lerp(path.samples[i % path.samples.Length], path.samples[(i + 1) % path.samples.Length],
                            index - i);
    }
    Vector3 Heading(float d) => (Sample(d + 2) - Sample(d - 2)).normalized;
    public Texture2D workshop, emblem;
    public NitroStage[] stages;
    NitroStage stage;
    bool race, playing, paused, done, fire;
    float timer, hp = 100, heading, height, vertical, respawn, impact;
    int score, place = 1;
    Vector3 position;
    readonly List<Rival> rivals = new();
    readonly Color[] paints = { Color.cyan,   Color.green, Color.red, new Color(.68f, .24f, 1),
                                Color.yellow, Color.white, Color.blue };
    class Rival
    {
        public Transform root;
        public Renderer[] bodyParts;
        public float line, pace, sideSpeed, reserve;
        public bool push, armedPower;
        public Flight jump;
        public float progress, hp = 100, sleep, cool;
        public int kills, target;
        public float think, guard;
    }
    void SetupWorld()
    {
        chase.farClipPlane = 1200;
        chase.nearClipPlane = .12f;
        QualitySettings.vSyncCount = 0;
        for (int i = 0; i < 7; i++)
        {
            var bot = Instantiate(levels[2]).transform;
            bot.rotation = car.GetChild(2).rotation;
            bot.localScale = car.GetChild(2).localScale;
            foreach (var part in bot.GetComponentsInChildren<Renderer>())
            {
                var mats = part.sharedMaterials;
                for (int j = 0; j < mats.Length; j++)
                {
                    var key = mats[j].name;
                    if (key == "Tangerine" || key == "Pulse" || key == "Acid")
                        mats[j] = Surface("Rival" + i, paints[i], .4f);
                    else if (palette.TryGetValue(key, out var mat))
                        mats[j] = mat;
                }
                part.sharedMaterials = mats;
            }
            var frame = new GameObject("Rival " + i).transform;
            bot.SetParent(frame, true);
            rivals.Add(new Rival { root = frame, bodyParts = bot.GetComponentsInChildren<Renderer>(true) });
        }
        PrepareHud();
        PrepareEffects();
        PrepareAtmosphere();
        SelectFinish(PlayerPrefs.GetInt("Finish", 0));
        PrepareRide();
        PrepareScrap();
        PrepareArsenal();
        PrepareCinema();
        PrepareRoad();
        PrepareDrums();
        PrepareThreats();
        Menu();
        var args = Environment.GetCommandLineArgs();
#if UNITY_STANDALONE
        if (Array.IndexOf(args, "-nitroReel") >= 0 || Array.IndexOf(args, "-nitroFilm") >= 0 ||
            Array.IndexOf(args, "-nitroLap") >= 0)
        {
            Application.runInBackground = true;
            StartCoroutine(Film());
            return;
        }
        if (Array.IndexOf(args, "-nitroSmoke") >= 0)
        {
            try
            {
                if (Axis(0) != 0 || Axis(.07f) != 0 || Axis(1.2f) != 1 || Axis(-1.2f) != -1 || Axis(.5f) <= 0 ||
                    Axis(.5f) >= .5f || Axis(-.5f) != -Axis(.5f))
                    throw new InvalidOperationException("Steering curve");
                Launch(false);
                if (panels.Count == 0)
                    throw new InvalidOperationException("Missing chassis");
                Deform(0, 1);
                if (plates[0].parent || playerGlass.GetFloat("_Cracks") <= 0)
                    throw new InvalidOperationException("Damage");
                Deform(0, 0);
                if (!plates[0].parent)
                    throw new InvalidOperationException("Repair");
                var victim = rivals[0];
                victim.guard = 0;
                victim.root.position = car.position + car.forward * 14;
                timer = 10;
                usePower = true;
                weapon = 1;
                Arsenal(.016f, 0);
                fire = false;
                for (int k = 0; k < 10; k++)
                    Arsenal(.016f, 0);
                if (victim.hp >= 100)
                    throw new InvalidOperationException("Rocket");
                weapon = 3;
                usePower = true;
                Arsenal(.016f, 0);
                if (stun[0] <= 0)
                    throw new InvalidOperationException("EMP");
                victim.hp = 10;
                usePower = true;
                weapon = 2;
                Arsenal(.016f, 0);
                victim.root.position = mines[0].position;
                fire = false;
                Arsenal(.25f, -1);
                if (victim.sleep <= 0)
                    throw new InvalidOperationException("Mine");
                Debug.Log("NITRO ARSENAL and damage passed");
                position = drumSites[0];
                TestDrums();
                if (!smashed[0])
                    throw new InvalidOperationException("Street impact");
                Launch(false);
                if (smashed[0])
                    throw new InvalidOperationException("Street reset");
                position = new Vector3(10.4f, 0, 25);
                ContactPatch(.016f);
                if (!(tyreGrip > .61f && tyreGrip < 1))
                    throw new InvalidOperationException("Split grip");
                Debug.Log("NITRO STREET and suspension passed");
                Launch(true, true);
                timer = 10;
                fire = true;
                Arsenal(.016f, 0);
                if (reload[0] > 0 || WeaponsLive) throw new InvalidOperationException("Pure Race armed");
                Debug.Log("NITRO PURE RACE passed");
                foreach (bool circuit in new[] { true, false })
                {
                    Launch(circuit);
                    motor.mute = fx.mute = true;
                    fire = true;
                    for (int step = 0; step < 14000 && !done; step++)
                    {
                        input = circuit ? Mathf.Clamp(-lane * .32f - slide * .1f, -1, 1) : Mathf.Sin(step * .018f);
                        drift = !circuit && step % 120 < 30;
                        nitro = fuel > 12;
                        FixedUpdate();
                        if (!float.IsFinite(tyreGrip) || tyreGrip < .59f || tyreGrip > 1.01f ||
                            !float.IsFinite(speed) || hp < 0 || fuel < 0 || fuel > 100 ||
                            (!circuit && Blocked(position)))
                            throw new InvalidOperationException("Vehicle state invalid at " + step);
                    }
                    if (!done)
                        throw new InvalidOperationException("No finish");
                    Debug.Log($"NITRO FINISHED {stage.name} after {timer:F2}s rank {place} KO {score}");
                    Menu();
                }
                Application.Quit(0);
            }
            catch (Exception e)
            {
                Debug.LogException(e);
                Application.Quit(1);
            }
            return;
        }
#endif
        if (Array.IndexOf(args, "-nitroRace") >= 0)
            Launch(true);
        if (Array.IndexOf(args, "-nitroCity") >= 0)
            Launch(false);
        if (Array.IndexOf(args, "-nitroReview") >= 0)
        {
            Application.runInBackground = true;
            StartCoroutine(Review());
        }
    }
    void Menu()
    {
        inspection = showroom = 0;
        ReleaseSteering();
        playing = paused = done = false;
        steer = speed = gunAngle = spin = recoil = 0;
        foreach (var s in stages)
            s.gameObject.SetActive(false);
        foreach (var b in rivals)
            b.root.gameObject.SetActive(false);
        car.gameObject.SetActive(false);
        FindAnyObjectByType<Light>().color = new Color(1, .89f, .77f);
        RenderSettings.fog = false;
        chase.clearFlags = CameraClearFlags.SolidColor;
        chase.backgroundColor = new Color(.08f, .06f, .09f);
        ClearEffects();
        ResetRide();
        RestoreScale();
        ramUntil = -10;
        longLoad = 0;
        Array.Clear(travel, 0, 4);
        Array.Clear(damper, 0, 4);
        ResetRacing();
        ResetArsenal();
        ResetCinema();
        ResetRoad();
    }
    void Launch(bool circuit, bool pure = false)
    {
        Menu();
        takedownTime = -10;
        pureRace = pure;
        race = circuit;
        stage = stages[race ? 0 : 1];
        stage.Construct();
        if (race) ResetBarriers();
        Shader.SetGlobalTexture("_Landscape", stage.panorama);
        stage.gameObject.SetActive(true);
        RenderSettings.fog = true;
        RenderSettings.fogColor = race ? new Color(.71f, .32f, .23f) : new Color(1, .76f, .52f);
        RenderSettings.fogDensity = race ? .006f : .005f;
        RenderSettings.fogMode = FogMode.ExponentialSquared;
        var light = FindAnyObjectByType<Light>();
        light.color = race ? new Color(1, .75f, .55f) : new Color(1, .93f, .8f);
        car.gameObject.SetActive(true);
        speed = lane = slide = distance = steer = input = heading = vertical = height = respawn = impact = 0;
        fuel = hp = 100;
        score = 0;
        place = circuit ? 8 : 1;
        timer = -3;
        position = new Vector3(0, 0, -94);
        for (int i = 0; i < 7; i++)
        {
            var b = rivals[i];
            b.root.gameObject.SetActive(true);
            b.progress = (i + 1) * 7;
            b.line = 6.7f * Mathf.Sin(i * 1.79f);
            b.pace = b.sideSpeed = 0;
            b.reserve = 73;
            b.armedPower = b.push = false;
            b.jump = default;
            b.hp = 100;
            b.sleep = 0;
            b.kills = 0;
            b.target = -2;
            b.think = .02f * i;
            b.guard = 1;
            b.cool = 1 + .25f * i;
            b.root.position = race ? Sample(b.progress) +
                                         Vector3.Cross(Vector3.up, Heading(b.progress)) * (6.7f * Mathf.Sin(i * 1.79f))
                                   : Quaternion.Euler(0, (i + 1) * 45, 0) * Vector3.back * 94;
            b.root.rotation = Quaternion.LookRotation(race ? Heading(b.progress) : -b.root.position);
        }
        if (backdrop)
            backdrop.SetActive(false);
        chase.fieldOfView = 57;
        playing = true;
        PositionCar();
        Deploy();
        LateUpdate();
        Debug.Log("NITRO STAGE " + stage.name);
    }
    void Update()
    {
        Engine();
        Budget();
        if (!playing)
        {
            RotateDisplay();
            return;
        }
        if (Input.GetKeyDown(KeyCode.Escape) && !done)
            paused = !paused;
        if (paused || done || !Application.isFocused)
        {
            ReleaseSteering();
            return;
        }
        input = (Input.GetKey(KeyCode.RightArrow) || Input.GetKey(KeyCode.D) ? 1 : 0) -
                (Input.GetKey(KeyCode.LeftArrow) || Input.GetKey(KeyCode.A) ? 1 : 0);
        nitro = Input.GetKey(KeyCode.Space);
        if (Input.GetKeyDown(KeyCode.Q)) usePower = true;
        fire = Input.GetKey(KeyCode.F);
        brake = Input.GetKey(KeyCode.DownArrow) || Input.GetKey(KeyCode.S);
        drift = Input.GetKey(KeyCode.LeftShift);
        ReadSteering();
#if UNITY_STANDALONE
        if (filming)
        {
            float turn = Turn(distance + 6, 32);
            float cycle = Mathf.Repeat(timer, 8);
            drift = cycle > 4 && cycle < 4.63f;
            float line = drift ? 5.8f : -2.5f * Mathf.Cos(timer * .8f);
            input = stickOffset =
                Mathf.Clamp((line - lane) * .24f - slide * .09f - roadYaw * .45f + turn * speed * .012f, -1, 1);
            weapon = 1;
            fire = timer > 1.15f;
            nitro = timer > 2.5f && cycle < 3.9f && Mathf.Abs(turn) < .47f;
            if (timer > 6)
                weapon = ((int)timer / 4) % 4;
            if (!race)
            {
                var to = -position;
                if (lockOn >= 0)
                    to = rivals[lockOn].root.position - position;
                else if (position.sqrMagnitude < 1800)
                    to = car.forward;
                input = stickOffset = Blocked(position + car.forward * 11)
                                          ? .91f
                                          : Mathf.Clamp(Vector3.SignedAngle(car.forward, to, Vector3.up) / 52 +
                                                            .38f * Mathf.Sin(timer * 1.8f),
                                                        -1, 1);
                drift = Mathf.Abs(input) > .8f;
                nitro = timer > 1.8f && timer < 3.5f;
                fire = timer > .5f;
                weapon = timer < 4 ? 1 : ((int)(timer / 3)) % 4;
            }
        }
#endif
        if (reviewDrift)
        {
            drift = true;
            input = stickOffset = .68f;
        }
    }
    static readonly Vector2 StickCenter = new(108, 394);
    const float StickTravel = 44;
    int? steeringFinger;
    bool steeringMouse;
    float stickOffset;

    static float Axis(float x)
    {
        // Small unintentional movements near the centre should not affect the car.
        float t = Mathf.InverseLerp(.09f, 1, Mathf.Abs(x));
        return Mathf.Sign(x) * t * (.65f + .35f * t);
    }
    void ReleaseSteering()
    {
        fire = nitro = brake = drift = usePower = false;
        firingFinger = null;
        manualAim = 0;
        input = stickOffset = 0;
        steeringFinger = null;
        steeringMouse = false;
    }
    void OnApplicationFocus(bool focused)
    {
        if (!focused)
            ReleaseSteering();
    }
    void OnApplicationPause(bool suspended)
    {
        if (suspended)
            ReleaseSteering();
    }
    readonly Rect selector = new Rect(731, 184, 201, 56);
    int? firingFinger;
    float manualAim, dragOrigin;
    bool reviewDrift;
    void ReadSteering()
    {
        bool hasOwner = false, hasFire = false;
        manualAim = Input.GetKey(KeyCode.J) ? -13 : Input.GetKey(KeyCode.L) ? 13 : 0;
        Vector2 pointer = default;
        for (int ti = 0; ti < Input.touchCount; ti++)
        {
            var touch = Input.GetTouch(ti);
            var p = ToHud(touch.position);
            if (touch.phase == TouchPhase.Ended || touch.phase == TouchPhase.Canceled)
                continue;
            if (touch.phase == TouchPhase.Began && steeringFinger == null && (p - StickCenter).sqrMagnitude <= 77 * 77)
                steeringFinger = touch.fingerId;
            if (steeringFinger == touch.fingerId)
            {
                pointer = p;
                hasOwner = true;
                continue;
            }
            if (touch.phase == TouchPhase.Began && selector.Contains(p))
                usePower = true;
            if (!pureRace && firingFinger == null && touch.phase == TouchPhase.Began &&
                (p - new Vector2(877,321)).sqrMagnitude <= 55 * 55)
            {
                firingFinger = touch.fingerId;
                dragOrigin = p.x;
            }
            if (firingFinger == touch.fingerId)
            {
                hasFire = fire = true;
                manualAim = Mathf.Clamp((p.x - dragOrigin) * .23f, -22, 22);
            }
            else if ((p - new Vector2(767,321)).sqrMagnitude < 47 * 47) drift = true;
            else if ((p - new Vector2(877,423)).sqrMagnitude < 47 * 47) nitro = true;
            else if ((p - new Vector2(767,423)).sqrMagnitude < 47 * 47) brake = true;
        }
        if (!hasFire) firingFinger = null;
        if (!hasOwner)
            steeringFinger = null;
        if (Input.touchCount > 0 || !Input.GetMouseButton(0))
            steeringMouse = false;
        else if (Input.GetMouseButtonDown(0))
            steeringMouse = (ToHud(Input.mousePosition) - StickCenter).sqrMagnitude <= 77 * 77;
        if (steeringMouse)
            pointer = ToHud(Input.mousePosition);
        if (hasOwner || steeringMouse)
        {
            stickOffset = Mathf.Clamp((pointer.x - StickCenter.x) / StickTravel, -1, 1);
            input = Axis(stickOffset);
        }
        else
            stickOffset = input;
    }
    bool Blocked(Vector3 p, float pad = 1.3f)
    {
        if (Mathf.Max(Mathf.Abs(p.x), Mathf.Abs(p.z)) > 183)
            return true;
        foreach (var b in stage.data.buildings)
            if (Mathf.Abs(b.z - p.x) < b.r + pad && Mathf.Abs(b.x - p.z) < b.r + pad)
                return true;
        return false;
    }
    void FixedUpdate()
    {
        if (!playing || paused || done)
            return;
        float dt = Time.fixedDeltaTime;
        timer += dt;
        if (timer < 0)
            return;
        float oldImpact = impact;
        if (respawn > 0)
        {
            impact = 0;
            ResetRacing();
            slide = 0;
            speed = 0;
            Combat(dt, false);
            Ride(dt, oldImpact);
            RoadTick(dt);
            if (!race && (timer >= 150 || score >= 10 || rivals.Exists(b => b.kills >= 10)))
                done = true;
            return;
        }
        bool boost = nitro && fuel > 0 && !brake;
        Transmission(dt, boost);
        fuel = Mathf.Clamp(fuel + dt * (boost ? -35 : (inWake ? 7 : 0) + (nitro ? 0 : 2.5f)), 0, 100);
        ContactPatch(dt);
        if(speed>9 && height<.15f) dust=Mathf.Clamp01(dust+dt*(.003f+.28f*(1-tyreGrip)+(drift?.028f:0)));
        float target = brake ? (race ? 8 : -10)
                             : (race ? 49 : 32) + (boost       ? 15 + 3 * boostStage
                                                   : drift     ? -6
                                                   : surge > 0 ? 11
                                                   : inWake    ? 4
                                                               : 0);
        target *= .64f + .36f * tyreGrip;
        float before = speed;
        speed = Mathf.MoveTowards(speed, target,
                                  dt * (target < speed ? 42
                                        : boost        ? 26 + 4 * boostStage
                                        : surge > 0    ? 32
                                                       : 18));
        longLoad = Mathf.Lerp(longLoad, (speed - before) / dt * .009f, dt * 9);
        Debris(dt);
        float assist = .38f * Mathf.Clamp01((Mathf.Abs(speed) - 20) / 46) * (1 - Mathf.Abs(input));
        steer = Mathf.Lerp(steer, input * (1 - assist), 1 - Mathf.Exp(-dt * (input*slide<0 && Mathf.Abs(input)>.08f?23:Mathf.Abs(input)<.05f?18:14)));
        brakeHeat = Mathf.Clamp01(brakeHeat + dt * ((brake || drift) && speed > 12 && height < .15f
            ? (brake ? 1.45f : .84f) : -.46f));
        if (palette.TryGetValue("Rotor", out var disc))
        {
            disc.EnableKeyword("_EMISSION");
            disc.SetColor("_EmissionColor", new Color(1, .075f, .01f) * (2.4f * brakeHeat * brakeHeat));
        }
        impact = Mathf.MoveTowards(impact, 0, dt * 3);
        if (race)
        {
            DriveCircuit(dt);
        }
        else
        {
            heading += (height > .25f ? .38f : 1) * steer * (drift ? 150 : 94) * dt * Mathf.Sign(speed);
            slide = Mathf.Lerp(slide, -steer * (drift ? 32 : 6), dt * 6 * tyreGrip);
            var pos = position + Quaternion.Euler(0, heading + slide, 0) * Vector3.forward * (speed * dt);
            if (Blocked(pos))
            {
                // Reflect only the blocked velocity component. Keep the free axis
                // moving so a grazing hit slides along the wall instead of trapping the car.
                Vector3 fwd = Quaternion.Euler(0, heading + slide, 0) * Vector3.forward;
                bool side = Blocked(new Vector3(pos.x, 0, position.z));
                if (side)
                    fwd.x *= -.65f;
                else
                    fwd.z *= -.65f;
                var escape = position + fwd * (speed * dt * .54f);
                if (Blocked(escape))
                    fwd = Quaternion.Euler(0, heading + slide, 0) * Vector3.back;
                else
                    position = escape;
                heading = Mathf.Atan2(fwd.x, fwd.z) * Mathf.Rad2Deg;
                slide = 0;
                speed *= .54f;
                impact = .8f;
            }
            else
                position = pos;
            vertical -= 24 * dt;
            height = Mathf.Max(0, height + vertical * dt);
            if (height == 0)
            {
                if (vertical < -4)
                {
                    bounceRate = -2;
                    impact = .37f;
                }
                vertical = 0;
            }
            foreach (var ramp in stage.data.ramps)
                if (Mathf.Abs(position.z - ramp.x) < 6 && Mathf.Abs(position.x - ramp.z) < 4)
                {
                    float y = (position.z - ramp.x + 6) * .19f;
                    if (y >= height)
                    {
                        height = y;
                        vertical = Mathf.Max(0, Mathf.Cos(heading * Mathf.Deg2Rad) * speed * .31f);
                    }
                }
        }
        Ride(dt, oldImpact);
        PositionCar();
        Articulate(dt);
        float focus = Mathf.Sin(Mathf.PI * Mathf.Clamp01((timer - takedownTime) / .48f));
        chase.fieldOfView = Mathf.Lerp(chase.fieldOfView,
                                       (boost       ? 64 + 2 * boostStage
                                       : surge > 0 ? 64
                                                   : 54 + Mathf.Abs(speed) * .136f) - focus * 2.2f,
                                       1-Mathf.Exp(-dt * (boost?8:5)));
        Combat(dt, boost);
        RoadTick(dt);
        if (race ? distance >= path.length * Laps : timer >= 150 || score >= 10 || rivals.Exists(b => b.kills >= 10))
        {
            done = true;
            if (race && !Application.isBatchMode) {
                string key=pureRace?"V6Pure":"V6Combat";
                PlayerPrefs.SetFloat(key,Mathf.Min(timer, PlayerPrefs.GetFloat(key,float.MaxValue)));
            }
        }
    }
    void PositionCar()
    {
        var f = race ? Heading(distance) : Quaternion.Euler(0, heading, 0) * Vector3.forward;
        car.position = race ? Sample(distance) + Vector3.Cross(Vector3.up, f) * lane : position + Vector3.up * height;
        car.position += Vector3.up * (bounce + (race ? height : 0));
        car.rotation = Quaternion.LookRotation(f) *
                       Quaternion.Euler(pitch - vertical * .85f, race ? roadYaw * Mathf.Rad2Deg : 0, bank);
    }
    void LateUpdate()
    {
        Shader.SetGlobalFloat("_RoadDust",playing?dust:0);
        Shader.SetGlobalMatrix("_BodyFrame", car.worldToLocalMatrix);
        Shader.SetGlobalFloat("_CarWear", playing ? Mathf.Clamp01(wear + 1 - hp * .01f) : 0);
        if (!playing)
        {
            Garage();
            Articulate(0);
            return;
        }
        aura.localPosition = new Vector3(0, .059f - height, 0);
        aura.localScale = new Vector3(4.34f, 7.25f, 1);
        var dir = race ? Vector3.Slerp(Quaternion.AngleAxis(roadYaw * Mathf.Rad2Deg, Vector3.up) * Heading(distance),
                                       Heading(distance + 7 + speed * .25f), drift ? .92f : .74f)
                       : Quaternion.Euler(0, heading, 0) * Vector3.forward;
        if (follow == Vector3.zero)
            follow = dir;
        if (!paused && !done)
        {
            if (race)
                for (int i = 0; i < turbines.Length; i++)
                    turbines[i].Rotate(0, 0, (i == 0 ? -83 : 83) * Time.deltaTime);
            float k=1-Mathf.Exp(-9*Time.deltaTime);
            follow = Vector3.Slerp(follow, dir, 1 - Mathf.Exp(-13 * Time.deltaTime));
            swing=Mathf.Lerp(swing,Mathf.Clamp(slide*(race?(drift?.13f:.057f):.037f),-1.55f,1.55f),k);
            chaseBank=Mathf.Lerp(chaseBank,steer*(drift?2.1f:.82f),k);
        }
        dir = follow;
        var pos = car.position +
                  Vector3.Cross(Vector3.up, dir) *
                      (swing + impact * .16f * Mathf.Sin(timer * 95)) -
                  dir * (8.32f + Mathf.Max(0, chase.fieldOfView - 60) * .085f) +
                  Vector3.up * (3.96f - .66f * Mathf.Clamp01(speed / 70) - bounce + impact * .13f * Mathf.Cos(timer * 78) - height * .34f);
        if (!race && Blocked(pos))
            pos = Vector3.Lerp(pos, car.position + Vector3.up * 7, .63f);
        // Avoid rendering through an overtaking vehicle when airborne.
        Vector3 ray = car.position - pos;
        float range = ray.magnitude;
        ray /= Mathf.Max(.01f, range);
        foreach (var rival in rivals)
        {
            var relative = rival.root.position + Vector3.up * 1.2f - pos;
            float forward = Vector3.Dot(relative, ray);
            bool obstructs = forward < range - 1.8f && forward > -2.8f &&
                (relative - ray * forward).sqrMagnitude < 5.3f;
            foreach (var part in rival.bodyParts)
                if (part.forceRenderingOff != obstructs) part.forceRenderingOff = obstructs;
        }
        chase.transform.position = pos;
        chase.transform.LookAt(car.position + dir * 9 + Vector3.up * .12f +
                               car.right * Mathf.Clamp(slide * .073f, -.9f, .9f));
        chase.transform.Rotate(0, 0, -bank * .22f-chaseBank);
        Cinema();
        stage.Follow(chase.transform.position);
    }
}
