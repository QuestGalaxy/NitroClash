using UnityEngine;
public sealed partial class NitroDrive
{
    readonly string[] weapons = { "GUN", "ROCKET", "MINE", "EMP" };
    readonly float[] delays = { .23f, 2.3f, 3.5f, 6 };
    readonly float[] reload = new float[4], stun = new float[7];
    int weapon, seeker;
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
        if (timer >= disabledUntil && fire && reload[weapon] <= 0 && respawn <= 0)
        {
            reload[weapon] = delays[weapon];
            recoil = .14f;
            fx.PlayOneShot(weapon == 0 ? gunshot : boom, .37f);
            if (weapon != 0)
                Buzz();
            switch (weapon)
            {
            case 0:
                Shot(0, car.position, target < 0 ? car.position + car.forward * 60 : rivals[target].root.position);
                if (target >= 0)
                    Strike(target, 26);
                break;
            case 1:
                seeker = target;
                flight = 1.9f;
                missile.position = car.position + Vector3.up * 1.45f;
                missile.up = car.forward;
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
                        Strike(i, 14);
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
                Detonate(missile.position, 74);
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
                        Detonate(mines[i].position, 87);
                        armed[i] = 0;
                        break;
                    }
            if (armed[i] <= 0)
                mines[i].gameObject.SetActive(false);
        }
    }
}
