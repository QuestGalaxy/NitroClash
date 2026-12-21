using UnityEngine;
public sealed partial class NitroDrive
{
    readonly string[] weapons = { "GUN", "ROCKET", "MINE", "EMP" };
    readonly float[] delays = { 1f / 12, 1, 1, 1 };
    readonly float[] reload = new float[4], stun = new float[7];
    int weapon, seeker;
    bool usePower, pureRace;
    float barrelHeat, cooling;
    bool WeaponsLive => !pureRace && timer >= (race ? 8 : 2);
    struct Round { public Vector3 pos, dir; public float remaining; }
    readonly Round[] rounds = new Round[6];
    int nextRound;
    void TraceRounds(float dt)
    {
        for (int k = 0; k < rounds.Length; k++)
        {
            ref var r = ref rounds[k];
            if (r.remaining <= 0) continue;
            float span = Mathf.Min(dt * 205, r.remaining);
            int index = -1;
            foreach (var b in rivals)
            {
                if (b.sleep > 0) continue;
                var delta = b.root.position - r.pos;
                float t = Mathf.Clamp(Vector3.Dot(delta, r.dir), 0, span);
                if ((delta - t * r.dir).sqrMagnitude > 1.8f) continue;
                index = rivals.IndexOf(b);
                span = t;
            }
            r.pos += span * r.dir;
            r.remaining -= span;
            if (!race && Blocked(r.pos, 0)) r.remaining = 0;
            else if (index >= 0)
            {
                Strike(index, (race ? 1.2f : 1.75f) * Mathf.Clamp(.52f + r.remaining / 52, .52f, 1));
                r.remaining = 0;
            }
        }
    }
    float flight, pulse;
    Transform missile;
    readonly Transform[] mines = new Transform[3], wave = new Transform[32];
    readonly float[] armed = new float[3];
    void PrepareArsenal()
    {
        missile = Fx("Rocket", new Color(1, .4f, .04f), PrimitiveType.Capsule);
        missile.localScale = new Vector3(.27f, 1, .27f);
        for (int i = 0; i < mines.Length; i++)
        {
            mines[i] = Fx("Mine", new Color(1, .01f, .03f), PrimitiveType.Cylinder);
            mines[i].localScale = new Vector3(1.35f, .15f, 1.35f);
        }
        for (int i = 0; i < wave.Length; i++)
            wave[i] = Fx("EMP", Color.cyan, PrimitiveType.Cube);
    }
    void ResetArsenal()
    {
        weapon = 0;
        barrelHeat = cooling = 0;
        usePower = false;
        System.Array.Clear(rounds, 0, rounds.Length);
        pulse = flight = 0;
        missile.gameObject.SetActive(false);
        foreach (var t in mines)
            t.gameObject.SetActive(false);
        foreach (var t in wave)
            t.gameObject.SetActive(false);
        foreach (var a in new[] { armed, reload, stun })
            System.Array.Clear(a, 0, a.Length);
    }
    void Strike(int i, float damage)
    {
        if (!HitRival(i, damage))
            return;
        takedownTime = timer;
        score++;
        fuel = Mathf.Min(100, fuel + 23);
        if (respawn <= 0)
            hp = Mathf.Min(100, hp + 15);
    }
    void Detonate(Vector3 center, float damage)
    {
        Wreck(0, center);
        for (int i = 0; i < rivals.Count; i++)
        {
            var p = rivals[i].root.position;
            float d = Vector3.Distance(center, p);
            if (d < 9 && Clear(center, p))
                Strike(i, damage * Mathf.Clamp01((9 - d) / 5));
        }
    }
    void Arsenal(float dt, int target)
    {
        for (int i = 0; i < reload.Length; i++)
            reload[i] = Mathf.Max(0, reload[i] - dt);
        TraceRounds(dt);
        cooling = Mathf.Max(0, cooling - dt);
        if (!fire || cooling > 0) barrelHeat = Mathf.Max(0, barrelHeat - dt * .68f);
        int action = usePower ? weapon : 0;
        bool trigger = usePower ? action > 0 : fire && cooling <= 0;
        usePower = false;
        if (WeaponsLive && timer >= disabledUntil && trigger && reload[action] <= .00001f && respawn <= 0)
        {
            reload[action] = delays[action];
            if (action > 0) weapon = 0;
            recoil = .14f;
            fx.PlayOneShot(action == 0 ? gunshot : boom, .37f);
            if (action != 0)
                Buzz();
            switch (action)
            {
            case 0:
                var dir = Quaternion.AngleAxis(manualAim, Vector3.up) * Vector3.ProjectOnPlane(car.forward, Vector3.up).normalized;
                rounds[nextRound++ % rounds.Length] = new Round { pos = car.position, dir = dir, remaining = 42 };
                Shot(0, car.position, car.position + dir * 42);
                barrelHeat += 1f / 36;
                if (barrelHeat >= .999f) cooling = 1.5f;
                break;
            case 1:
                seeker = -1;
                flight = 1.9f;
                missile.position = car.position + Vector3.up * 1.45f;
                missile.up = Quaternion.AngleAxis(manualAim, Vector3.up) * car.forward;
                missile.gameObject.SetActive(true);
                break;
            case 2:
                int slot = System.Array.IndexOf(armed, 0f);
                if (slot < 0)
                    slot = 0;
                var at = car.position - car.forward * 3;
                at.y = car.position.y - height + .17f;
                if (!race && Blocked(at, 0))
                    at = position + Vector3.up * .17f;
                mines[slot].position = at;
                armed[slot] = 10;
                mines[slot].gameObject.SetActive(true);
                break;
            case 3:
                pulse = .48f;
                for (int i = 0; i < wave.Length; i++)
                {
                    wave[i].position = car.position + Vector3.up * .5f;
                    wave[i].rotation = Quaternion.Euler(0, i * 360f / wave.Length, 0);
                    wave[i].gameObject.SetActive(true);
                }
                for (int i = 0; i < rivals.Count; i++)
                {
                    var b = rivals[i];
                    if (b.guard <= 0 && b.sleep <= 0 && Vector3.Distance(b.root.position, car.position) < 32 &&
                        Clear(car.position, b.root.position))
                    {
                        stun[i] = 2.4f;

                    }
                }
                break;
            }
        }
        if (pulse > 0)
        {
            pulse -= dt;
            foreach (var t in wave)
            {
                t.position += t.forward * (32 * dt / .48f);
                t.localScale = new Vector3(6.4f * (1 - pulse / .48f), .1f, .15f);
                if (pulse <= 0)
                    t.gameObject.SetActive(false);
            }
        }
        if (flight > 0)
        {
            flight -= dt;
            if (seeker >= 0 && rivals[seeker].sleep <= 0)
            {
                var dir = rivals[seeker].root.position + Vector3.up - missile.position;
                if (dir.sqrMagnitude > .001f)
                    missile.up = dir.normalized;
            }
            var next = missile.position + missile.up * (dt * 112);
            if (!race && Blocked(next, 0))
                flight = 0;
            else
                missile.position = next;
            foreach (var b in rivals)
                if (b.sleep <= 0 && (b.root.position + Vector3.up - missile.position).sqrMagnitude < 6)
                    flight = 0;
            if (flight <= 0)
            {
                Detonate(missile.position, race ? 20 : 28);
                missile.gameObject.SetActive(false);
            }
        }
        for (int i = 0; i < armed.Length; i++)
        {
            if (armed[i] <= 0)
                continue;
            armed[i] = Mathf.Max(0, armed[i] - dt);
            if (armed[i] < 9.8f)
                foreach (var b in rivals)
                    if (b.sleep <= 0 && (b.root.position - mines[i].position).sqrMagnitude < 12)
                    {
                        Detonate(mines[i].position, race ? 18 : 25);
                        armed[i] = 0;
                        break;
                    }
            if (armed[i] <= 0)
                mines[i].gameObject.SetActive(false);
        }
    }
}
