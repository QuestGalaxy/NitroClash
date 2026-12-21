using System;
using System.Collections;
using System.IO;
using UnityEngine;

public sealed partial class NitroDrive
{
    readonly Color ink = new Color(.01f, .008f, .019f, .88f), gold = new Color(1, .78f, .08f),
                   ice = new Color(.14f, .92f, 1);
    GameObject backdrop;
    float scale;
    Vector2 margin;
    Vector2 ToHud(Vector2 pt) => (new Vector2(pt.x, Screen.height - pt.y) - margin) / Mathf.Max(.001f, scale);
    float garageYaw, lastPointer, showroom, inspection;
    int finishIndex;
    readonly Color[] finishes = { new Color(1, .335f, .044f), new Color(.024f, .81f, .91f),
                                  new Color(.87f, .025f, .103f), new Color(.41f, .13f, .92f),
                                  new Color(.85f, .9f, .97f) };
    void SelectFinish(int index)
    {
        finishIndex = Mathf.Clamp(index, 0, finishes.Length - 1);
        palette["Tangerine"].SetColor("_Tint", finishes[finishIndex]);
    }
    void StudioControls()
    {
        Box(new Rect(582, 400, 343, 57), ink);
        for (int i = 0; i < finishes.Length; i++)
        {
            var r = new Rect(589 + 44 * i, 404, 42, 48);
            if (GUI.Button(r, GUIContent.none, GUIStyle.none))
            {
                SelectFinish(i);
                PlayerPrefs.SetInt("Finish", i);
            }
            Image(new Rect(r.x + 4, r.y + 6, 34, 34), disc, finishIndex == i ? Color.white : Color.black);
            Image(new Rect(r.x + 7, r.y + 9, 28, 28), disc, finishes[i]);
        }
        if (Tap(new Rect(814, 405, 105, 44), inspection > .5f ? "RESET" : "INSPECT", false, 17))
            inspection = 1 - inspection;
    }

    bool turning;
    void RotateDisplay()
    {
        if (Input.GetMouseButtonDown(0))
        {
            lastPointer = Input.mousePosition.x;
            turning = ToHud(Input.mousePosition).x < 565;
        }
        if (Input.GetMouseButton(0) && turning)
        {
            garageYaw -= .45f * (Input.mousePosition.x - lastPointer) / Mathf.Max(.25f, scale);
            lastPointer = Input.mousePosition.x;
        }
    }
    void Garage()
    {
        if (!backdrop)
        {
            backdrop = GameObject.CreatePrimitive(PrimitiveType.Quad);
            Destroy(backdrop.GetComponent<Collider>());
            var mat = new Material(stages[0].shader);
            mat.SetTexture("_BaseMap", workshop);
            mat.SetFloat("_Light", 0);
            mat.SetFloat("_Sky", 1);
            var r = backdrop.GetComponent<Renderer>();
            r.sharedMaterial = mat;
            r.shadowCastingMode = UnityEngine.Rendering.ShadowCastingMode.Off;
            var mesh = backdrop.GetComponent<MeshFilter>().mesh;
            mesh.colors = new[] { Color.white, Color.white, Color.white, Color.white };
        }
        backdrop.SetActive(true);
        car.gameObject.SetActive(true);
        showroom = Mathf.Lerp(showroom, inspection, 1 - Mathf.Exp(-Time.unscaledDeltaTime * 7));
        chase.fieldOfView = Mathf.Clamp(68f / chase.aspect, 35, 48) - showroom * 4;
        chase.transform.position = new Vector3(0, 2.84f, -8);
        chase.transform.LookAt(new Vector3(0, 1.21f, 0));
        backdrop.transform.position = chase.transform.position + chase.transform.forward * 16;
        backdrop.transform.rotation = chase.transform.rotation;
        float h = 32.1f * Mathf.Tan(chase.fieldOfView * .5f * Mathf.Deg2Rad);
        backdrop.transform.localScale = new Vector3(h * chase.aspect, h, 1);
        aura.localPosition = new Vector3(0, .012f, 0);
        aura.localScale = new Vector3(5.15f, 7.9f, 1);
        car.position = new Vector3(-1.66f, .205f, 0);
        car.rotation = Quaternion.Euler(0, 118 + garageYaw + Mathf.Sin(Time.unscaledTime * .43f) * 11, 0);
    }
    void Box(Rect r, Color color)
    {
        GUI.color = color;
        GUI.DrawTexture(r, Texture2D.whiteTexture);
        GUI.color = Color.white;
    }
    Font display;
    Texture2D disc, ring, shadow;
    readonly System.Collections.Generic.Dictionary<string, Texture2D> icons = new();
    readonly string[] buttons = { "OctagonMinus", "Wind", "Zap", "Rocket" };
    readonly float[] centers = { 767, 767, 877, 877 };
    GUIStyle textStyle;
    bool muted;
    void PrepareHud()
    {
        display = Resources.Load<Font>("Interface/Barlow");
        foreach (var t in Resources.LoadAll<Texture2D>("Interface"))
            icons[t.name] = t;
        Texture2D Radial(int kind)
        {
            var tex = new Texture2D(192, 192, TextureFormat.RGBA32, true);
            var pixels = new Color32[192 * 192];
            for (int i = 0; i < pixels.Length; i++)
            {
                var d = new Vector2(i % 192 - 95.5f, i / 192 - 95.5f).magnitude / 96;
                float alpha = kind == 2 ? Mathf.Pow(Mathf.Clamp01(1 - d * d), 2) : Mathf.Clamp01((.994f - d) * 100);
                if (kind == 1)
                    alpha *= Mathf.Clamp01((d - .942f) * 90);
                pixels[i] = new Color(1, 1, 1, alpha);
            }
            tex.SetPixels32(pixels);
            tex.Apply(true, true);
            return tex;
        }
        disc = Radial(0);
        ring = Radial(1);
        shadow = Radial(2);
        muted = PlayerPrefs.GetInt("Mute", 0) == 1;
    }
    void Image(Rect r, Texture2D t, Color color)
    {
        GUI.color = color;
        GUI.DrawTexture(r, t, ScaleMode.StretchToFill, true);
        GUI.color = Color.white;
    }
    void Icon(float x, float y, float size, string key,
              Color color) => Image(new Rect(x - size / 2, y - size / 2, size, size), icons[key], color);
    void Text(Rect r, string s, int size, Color col, TextAnchor align = TextAnchor.MiddleCenter)
    {
        textStyle ??= new GUIStyle(GUI.skin.label) { font = display, wordWrap = false, padding = new RectOffset() };
        textStyle.fontSize = size;
        textStyle.alignment = align;
        textStyle.normal.textColor = col;
        GUI.Label(r, s, textStyle);
    }
    bool Tap(Rect r, string s, bool accent = false, int size = 22)
    {
        bool active = GUI.Button(r, GUIContent.none, GUIStyle.none);
        Box(r, accent ? gold : ink);
        Box(new Rect(r.x, r.yMax - 3, r.width, 3), accent ? new Color(1, .4f, .04f) : gold);
        Text(r, s, size, accent ? ink : Color.white);
        return active;
    }
    void Mode(float y, bool circuit)
    {
        var r = new Rect(582, y, 343, 82);
        bool selected = GUI.Button(r, GUIContent.none, GUIStyle.none);
        Box(r, circuit ? gold : ink);
        Box(new Rect(r.x, y, 4, 82), circuit ? Color.white : gold);
        var fg = circuit ? ink : Color.white;
        Icon(622, y + 41, 34, circuit ? "Flag" : "Skull", fg);
        Text(new Rect(662, y + 4, 220, 44), circuit ? "COMBAT RACE" : "DEATHMATCH", 34, fg, TextAnchor.MiddleLeft);
        Text(new Rect(662, y + 42, 237, 31), circuit ? "SKULL PASS    /    4 LAPS" : "DUST CITY    /    10 KO", 17,
             circuit ? ink : gold, TextAnchor.MiddleLeft);
        Icon(894, y + 41, 22, "ChevronRight", fg);
        if (selected)
            Launch(circuit);
    }
    void OnGUI()
    {
        var area = Screen.safeArea;
        scale = Mathf.Min(area.width / 960, area.height / 480);
        margin = new Vector2(area.center.x - 480 * scale, Screen.height - area.center.y - 240 * scale);
        GUI.matrix = Matrix4x4.TRS(margin, Quaternion.identity, new Vector3(scale, scale, 1));
        if (!playing)
        {
            GUI.DrawTexture(new Rect(23, 15, 98, 65), emblem, ScaleMode.ScaleToFit, true);
            Text(new Rect(117, 15, 320, 61), "NITROCLASH", 42, Color.white, TextAnchor.MiddleLeft);
            var volume = new Rect(874, 20, 51, 49);
            if (GUI.Button(volume, GUIContent.none, GUIStyle.none))
            {
                muted = !muted;
                PlayerPrefs.SetInt("Mute", muted ? 1 : 0);
            }
            Box(volume, ink);
            Icon(volume.center.x, volume.center.y, 25, muted ? "VolumeX" : "Volume2", Color.white);
            Box(new Rect(582, 91, 343, 62), ink);
            Text(new Rect(602, 88, 205, 65), "HAVOC", 51, Color.white, TextAnchor.MiddleLeft);
            Text(new Rect(787, 95, 119, 55), "V5", 22, gold, TextAnchor.MiddleRight);
            Mode(160, true);
            Mode(309, false);
            if (Tap(new Rect(582, 250, 343, 51), "PURE RACE")) Launch(true, true);
            StudioControls();
            return;
        }
        if (paused || done)
        {
            Box(new Rect(-500, -500, 1960, 1480), new Color(0, 0, 0, .58f));
            Box(new Rect(265, 78, 430, 366), ink);
            Text(new Rect(265, 102, 430, 74), done ? "FINISH    #" + place : "PAUSED", 52, gold);
            Text(new Rect(265, 172, 430, 41), race && done ? $"{timer:F2} S    /    BEST {PlayerPrefs.GetFloat(pureRace?"V6Pure":"V6Combat",timer):F2} S" : (race ? "SKULL PASS" : "DUST CITY") + "    /    " + score + " KO", 23,
                 Color.white);
            if (Tap(new Rect(305, 224, 350, 64), done ? "REPLAY" : "RESUME", true, 29))
            {
                if (done)
                    Launch(race, pureRace);
                else
                    paused = false;
            }
            if (Tap(new Rect(305, 304, 350, 64), "GARAGE", false, 27))
                Menu();
            if (Tap(new Rect(355, 380, 250, 48), vibration ? "VIBRATION ON" : "VIBRATION OFF"))
            {
                vibration = !vibration;
                PlayerPrefs.SetInt("Vibration", vibration ? 1 : 0);
                Buzz();
            }
            return;
        }
        if (impact > 0)
            Box(new Rect(-400, -400, 1760, 1280), new Color(1, .13f, .025f, .14f * impact));
        Box(new Rect(20, 16, 148, 52), ink);
        Text(new Rect(24, 16, 69, 49), race ? $"{place}/8" : $"{score}/10", 32, gold);
        int left = Mathf.Max(0, Mathf.CeilToInt(150 - Mathf.Max(0, timer)));
        Text(new Rect(89, 16, 72, 49),
             race ? $"LAP {Mathf.Min(Laps,1+(int)(distance/path.length))}/{Laps}" : $"{left/60:00}:{left%60:00}", 22,
             Color.white);
        if (!pureRace && timer >= 0)
        {
            Box(new Rect(20, 70, 148, 28), ink);
            Text(new Rect(20, 70, 148, 28), $"{Mathf.CeilToInt(hp*10)} HP", 18, ice);
            if (WeaponsLive && respawn <= 0)
            {
                Vector3 mark = ToHud(chase.WorldToScreenPoint(car.position + Vector3.up * 1.3f +
                    Quaternion.AngleAxis(manualAim, Vector3.up) * car.forward * 24));
                Image(new Rect(mark.x - 12, mark.y - 12, 24, 24), ring, Color.white);
            }
        }
        Radar();
        if (timer > 0 && respawn <= 0 && (timer < warning || timer < disabledUntil))
        {
            Box(new Rect(391, 19, 178, 36), ink);
            Text(new Rect(391, 19, 178, 36), timer < disabledUntil ? "EMP  /  JAMMED" : "MISSILE LOCK", 21,
                 new Color(1, .38f, .15f));
        }
        var stop = new Rect(885, 16, 54, 52);
        if (GUI.Button(stop, GUIContent.none, GUIStyle.none))
            paused = true;
        Box(stop, ink);
        Icon(stop.center.x, stop.center.y, 22, "Pause", Color.white);
        if (timer < -.58f)
        {
            var title = new Rect(20, 80, 239, 52);
            Box(title, ink);
            Box(new Rect(20, 80, 5, 52), gold);
            Text(title, race ? "SKULL PASS" : "DUST CITY", 30, Color.white);
            Box(new Rect(20, 130, 239 * (timer + 3) / 2.42f, 3), gold);
        }
        if (timer < 0)
        {
            Box(new Rect(401, 16, 158, 52), ink);
            int count = Mathf.CeilToInt(-timer);
            for (int i = 0; i < 3; i++)
                Image(new Rect(414 + i * 36, 31, 22, 22), disc, i <= 3 - count ? gold : new Color(.34f, .29f, .24f));
            Text(new Rect(518, 14, 35, 52), count.ToString(), 36, Color.white);
        }
        else if (respawn > 0)
            Text(new Rect(282, 105, 396, 93), "WRECKED", 67, gold);
        Box(new Rect(304, 425, 203, 44), ink);
        Text(new Rect(308, 424, 82, 42), $"{Mathf.Abs(speed)*3.6f:0} KM/H", 19, Color.white);
        for (int i = 0; i < 8; i++)
        {
            Box(new Rect(394 + i * 13, 435, 12, 8), fuel > i * 12.5f ? ice : Color.black);
            Box(new Rect(394 + i * 13, 448, 12, 8), hp > i * 12.5f ? Color.green : Color.black);
        }
        if (timer > 0 && timer < ramUntil)
            Text(new Rect(384, 87, 192, 41), "TAKEDOWN", 29, gold);
        Text(new Rect(271, 424, 32, 42), speed < 0 ? "R" : gear.ToString(), 23, ice);
        if (respawn <= 0 && (timer < awardUntil || chain > 0 || boostStage > 0 || surge > 0 || inWake))
        {
            Box(new Rect(20, 74, 148, 38), ink);
            Text(new Rect(20, 74, 148, 38),
                 timer < awardUntil     ? award
                 : PerfectRelease && drift ? "RELEASE!"
                 : boostStage > 0         ? $"NITRO {boostStage}"
                 : surge > 0            ? "DRIFT BOOST"
                 : inWake && chain <= 0 ? "SLIPSTREAM"
                                        : $"DRIFT  x{1+Mathf.FloorToInt(chain)}",
                 22, ice);
        }
        if (!pureRace)
        {
            if (Tap(selector, weapon > 0 ? weapons[weapon] : "POWER", weapon > 0) && !Application.isMobilePlatform)
                usePower = true;
            Box(new Rect(731, 238, 201 * barrelHeat, 4), cooling > 0 ? Color.red : gold);
            Text(new Rect(754, 244, 160, 24), !WeaponsLive ? "SAFE" : cooling > 0 ? "COOLING" : "FIRE", 18, Color.white);
        }
        DrawStick();
        for (int i = 0; i < buttons.Length; i++)
        {
            if (pureRace && i == 3) continue;
            float x = centers[i], y = i == 3 || i == 1 ? 321 : 423;
            bool down = i == 0 ? brake : i == 1 ? drift : i == 2 ? nitro : fire;
            float d = (i == 3 ? 102 : 71) * (down ? .92f : 1);
            var r = new Rect(x - d / 2, y - d / 2, d, d);
            Color tone = i == 2 ? ice : Color.white;
            Image(r, disc, i == 3 || down ? gold : ink);
            Image(r, ring, tone);
            Icon(x, y, d * .44f, buttons[i], i == 3 || down ? ink : tone);
        }
    }
    void DrawStick()
    {
        var c = StickCenter;
        float x = c.x + StickTravel * stickOffset;
        var rim = new Rect(c.x - 67, c.y - 67, 134, 134);
        Image(rim, disc, new Color(.012f, .009f, .025f, .68f));
        Image(rim, ring, new Color(1, 1, 1, .42f));
        Box(new Rect(c.x - 46, c.y - 2, 92, 4), new Color(1, 1, 1, .22f));
        Box(new Rect(Mathf.Min(x, c.x), c.y - 2, Mathf.Abs(x - c.x), 4), gold);
        Icon(c.x - 48, c.y, 19, "ChevronLeft", input < 0 ? gold : Color.white);
        Icon(c.x + 48, c.y, 19, "ChevronRight", input > 0 ? gold : Color.white);
        var knob = new Rect(x - 28, c.y - 28, 56, 56);
        Image(new Rect(x - 33, c.y - 30, 66, 66), disc, new Color(0, 0, 0, .46f));
        Image(knob, disc, gold);
        Image(knob, ring, new Color(1, .95f, .7f, .83f));
        for (int k = -1; k <= 1; k++)
            Box(new Rect(x + k * 6 - 1.5f, c.y - 8, 3, 16), ink);
    }
#if UNITY_STANDALONE
    // Capture gameplay at a fixed simulation cadence, independent of encoding time.
    bool filming;
    IEnumerator Film()
    {
        bool reel = Array.IndexOf(Environment.GetCommandLineArgs(), "-nitroReel") >= 0;
        var dir = Path.Combine(Application.persistentDataPath, reel ? "Reel" : "Film");
        Directory.CreateDirectory(dir);
        Time.captureFramerate = 30;
        filming = true;
        bool sound = reel && AudioRenderer.Start();
        using var pcm = sound ? File.Create(Path.Combine(dir, "mix.f32")) : null;
        if (sound)
            Debug.Log($"NITRO AUDIO {AudioSettings.outputSampleRate} {AudioSettings.speakerMode}");
        Launch(true);
        var end = new WaitForEndOfFrame();
        int frames = reel ? 1800 : Array.IndexOf(Environment.GetCommandLineArgs(), "-nitroLap") >= 0 ? 1800 : 240;
        for (int i = 0; i < frames; i++)
        {
            if (reel && i == 1080)
                Launch(false);
            yield return end;
            if (sound)
            {
                int samples = AudioRenderer.GetSampleCountForCaptureFrame() * 2;
                if (samples > 0)
                {
                    using var mix = new Unity.Collections.NativeArray<float>(samples, Unity.Collections.Allocator.Temp);
                    if (!AudioRenderer.Render(mix))
                        throw new InvalidOperationException("Audio capture");
                    byte[] bytes = new byte[samples * 4];
                    Buffer.BlockCopy(mix.ToArray(), 0, bytes, 0, bytes.Length);
                    pcm.Write(bytes, 0, bytes.Length);
                }
            }
            var image = ScreenCapture.CaptureScreenshotAsTexture();
            File.WriteAllBytes(Path.Combine(dir, $"{i:0000}.jpg"), image.EncodeToJPG(94));
            Destroy(image);
        }
        if (sound)
        {
            AudioRenderer.Stop();
            pcm.Flush();
        }
        Time.captureFramerate = 0;
        Debug.Log("NITRO FILM " + dir);
        Application.Quit();
    }
#endif
    IEnumerator Review()
    {
        string dir = Path.Combine(Application.persistentDataPath, "Review");
        Directory.CreateDirectory(dir);
        foreach (string page in new[] { "Garage", "Grid", "Race", "Blast", "City", "Drift" })
        {
            if (page == "Drift")
            {
                reviewDrift = true;
                weapon = 1;
            }
            else if (page == "Grid" || page == "City")
                Launch(page == "Grid");
            else if (page == "Blast")
                Ignite(car.position + car.forward * 19 + car.right * 4);
            yield return new WaitForSecondsRealtime(page == "Grid"     ? .68f
                                                    : page == "Race"   ? 4.02f
                                                    : page == "Blast"  ? .24f
                                                    : page == "Drift"  ? .57f
                                                    : page == "Garage" ? 1
                                                                       : 4.7f);
            yield return new WaitForEndOfFrame();
            var image = ScreenCapture.CaptureScreenshotAsTexture();
            File.WriteAllBytes(Path.Combine(dir, page + ".png"), image.EncodeToPNG());
            Destroy(image);
            Debug.Log("NITRO CHECK " + page + " " + dir);
        }
        Application.Quit();
    }
}
