using UnityEngine;

public sealed partial class NitroDrive
{
    Transform[] shots = new Transform[8], jets = new Transform[4];
    float[] life = new float[8];
    Transform Fx(string key, Color col, PrimitiveType kind)
    {
        var go = GameObject.CreatePrimitive(kind);
        Destroy(go.GetComponent<Collider>());
        var m = Surface(key, col);
        m.shader = stages[0].shader;
        m.SetFloat("_Light", 0);
        m.SetColor("_Tint", new Color(col.r * 3, col.g * 3, col.b * 3, 1));
        var r = go.GetComponent<MeshRenderer>();
        r.sharedMaterial = m;
        r.shadowCastingMode = UnityEngine.Rendering.ShadowCastingMode.Off;
        go.SetActive(false);
        return go.transform;
    }
    Mesh ExhaustCone()
    {
        var m = new Mesh { name = "Exhaust cone" };
        var points = new Vector3[50];
        var indices = new int[240];
        var colour = new Color[50];
        var widths = new[] { .54f, .62f, .46f, .23f, .002f };
        var gradient = new[] { new Color(1, .99f, 1), new Color(.76f, .94f, 1), new Color(.22f, .71f, 1),
                               new Color(.14f, .42f, 1), new Color(.15f, .19f, 1) };
        int k = 0;
        for (int r = 0; r < 5; r++)
            for (int i = 0; i < 10; i++)
            {
                float a = i * Mathf.PI * .2f;
                int j = r * 10 + i, h = r * 10 + (i + 1) % 10;
                points[j] = new Vector3(Mathf.Cos(a) * widths[r], Mathf.Sin(a) * widths[r], .5f - r * .25f);
                colour[j] = gradient[r];
                if (r == 0)
                    continue;
                indices[k++] = j - 10;
                indices[k++] = j;
                indices[k++] = h;
                indices[k++] = j - 10;
                indices[k++] = h;
                indices[k++] = h - 10;
            }
        m.vertices = points;
        m.colors = colour;
        m.triangles = indices;
        m.RecalculateNormals();
        return m;
    }
    void PrepareEffects()
    {
        for (int i = 0; i < 8; i++)
        {
            shots[i] =
                Fx(i == 0 ? "Arc" : "Bullet", i == 0 ? Color.cyan : new Color(1, .38f, .06f), PrimitiveType.Cube);
        }
        var plume = ExhaustCone();
        for (int i = 0; i < 4; i++)
        {
            jets[i] = Fx("Jet", new Color(.06f, .73f, 1), PrimitiveType.Sphere);
            jets[i].GetComponent<MeshFilter>().sharedMesh = plume;
            jets[i].SetParent(car, false);
            jets[i].localPosition = new Vector3((i < 2 ? -1 : 1) * (i % 2 == 0 ? .47f : .74f), .47f, -3.42f);
        }
    }
    void ClearEffects()
    {
        for (int i = 0; i < Pieces; i++)
        {
            ttl[i] = 0;
            if (scrap[i])
                scrap[i].gameObject.SetActive(false);
        }
        for (int i = 0; i < 8; i++)
        {
            life[i] = 0;
            shots[i].gameObject.SetActive(false);
        }
        foreach (var jet in jets)
            jet.gameObject.SetActive(false);
    }
    bool Clear(Vector3 a, Vector3 b)
    {
        if (race)
            return true;
        for (float t = .035f; t < 1; t += .035f)
            if (Blocked(Vector3.Lerp(a, b, t), 0))
                return false;
        return true;
    }
    void Shot(int i, Vector3 a, Vector3 b)
    {
        a += Vector3.up * 2.2f;
        b += Vector3.up;
        var t = shots[i];
        t.position = (a + b) * .5f;
        t.rotation = Quaternion.LookRotation(b - a);
        t.localScale = new Vector3(.059f, .059f, Vector3.Distance(a, b));
        life[i] = .069f;
        t.gameObject.SetActive(true);
    }
    void Wreck(int i, Vector3 at)
    {
        fx.PlayOneShot(boom, .6f);
        Ignite(at);
        Scatter(at, 16, Vector3.zero);
    }
    // A negative target identifies the driver. All eight cars may engage each other.
    int ChooseOpponent(int index)
    {
        var bot = rivals[index];
        Vector3 from = bot.root.position;
        float best = float.PositiveInfinity;
        int enemy = -2;
        for (int j = -1; j < rivals.Count; j++)
        {
            if (j == index || (j < 0 ? respawn > -1.8f : rivals[j].sleep > 0 || rivals[j].guard > 0))
                continue;
            var to = j < 0 ? car.position : rivals[j].root.position;
            var dir = to - from;
            float cost = dir.magnitude * (1.2f - .31f * Vector3.Dot(dir.normalized, bot.root.forward));
            if (race && Vector3.Dot(dir, bot.root.forward) < 0)
                continue;
            if (index % 3 == 0)
                cost *= .65f + .0035f * (j < 0 ? hp : rivals[j].hp);
            if (index % 3 == 1 && (j < 0 ? boostStage > 0 : rivals[j].push))
                cost *= .65f;
            if (cost >= best || !Clear(from, to))
                continue;
            best = cost;
            enemy = j;
        }
        return enemy;
    }
    bool HitRival(int j, float damage)
    {
        var victim = rivals[j];
        if (!WeaponsLive || victim.sleep > 0 || victim.guard > 0)
            return false;
        victim.hp -= damage;
        if (victim.hp > 0)
            return false;
        Wreck(j + 1, victim.root.position);
        victim.root.gameObject.SetActive(false);
        victim.sleep = 1.8f;
        return true;
    }
    void Combat(float dt, bool boost)
    {
        if (boost || surge > 0)
            palette["Jet"].SetColor("_Tint", !boost            ? new Color(5, 1.12f, .18f, 1)
                                             : boostStage == 3 ? new Color(2.44f, 2.55f, 5, 1)
                                                               : new Color(1.43f, 2.58f, 4, 1));
        foreach (var jet in jets)
        {
            jet.gameObject.SetActive(boost || surge > 0);
            float length = 1.1f + .54f * boostStage + .24f * Mathf.Sin(53 * timer + jet.localPosition.x * 13);
            var exhaust = jet.localPosition;
            exhaust.z = -2.46f - length * .5f;
            jet.localPosition = exhaust;
            jet.localScale = new Vector3(.18f, .18f, length);
        }
        for (int i = 0; i < 8; i++)
        {
            if ((life[i] -= dt) <= 0)
                shots[i].gameObject.SetActive(false);
        }
        respawn -= dt;
        if (WeaponsLive) Threats(dt);
        if (respawn <= 0 && !car.gameObject.activeSelf)
        {
            hp = 100;
            wear = 0;
            car.gameObject.SetActive(true);
        }
        int target = -1;
        float nearest = 95;
        place = 1;
        for (int i = 0; i < rivals.Count; i++)
        {
            var b = rivals[i];
            var t = b.root;
            if (race ? b.progress > distance : b.kills > score)
                place++;
            if (b.sleep > 0)
            {
                b.sleep -= dt;
                if (b.sleep <= 0)
                {
                    b.hp = 100;
                    b.cool = 1;
                    b.guard = 1.6f;
                    stun[i] = 0;
                    if (!race)
                        t.position = Quaternion.Euler(0, 45 * (i + 1), 0) * Vector3.back * 94;
                    t.gameObject.SetActive(true);
                }
                continue;
            }
            b.guard -= dt;
            stun[i] -= dt;
            bool jammed = stun[i] > 0;
            b.think -= dt;
            if (b.think <= 0)
            {
                b.target = ChooseOpponent(i);
                b.think = .17f + .011f * i;
            }
            var opponent = b.target < 0 ? car : rivals[b.target].root;
            bool valid = b.target != -2 &&
                         (b.target < 0 ? respawn <= -1.8f : rivals[b.target].sleep <= 0 && rivals[b.target].guard <= 0);
            if (race)
            {
                RaceOpponent(b, i, dt, jammed);
            }
            else
            {
                var aim = (valid ? opponent.position : Vector3.zero) - t.position;
                aim.y = 0;
                if (aim.sqrMagnitude > .01f)
                {
                    var desired = Quaternion.LookRotation(aim) *
                                  Quaternion.Euler(0,
                                                   aim.magnitude < (i % 3 == 0 ? 11 : 22)
                                                       ? (i % 2 == 0 ? 74 : -74)
                                                       : (i % 3 == 0 ? 4 : 25) * Mathf.Sin(timer + i),
                                                   0);
                    if (Blocked(t.position + t.forward * 8))
                    {
                        float turn = Blocked(t.position + t.right * 9) ? -94 : 94;
                        desired = t.rotation * Quaternion.Euler(0, turn, 0);
                    }
                    t.rotation = Quaternion.RotateTowards(t.rotation, desired, dt * 112);
                    var p = t.position + t.forward * (dt * (jammed ? .28f : 1) * (16 + i));
                    if (!Blocked(p))
                        t.position = p;
                    else
                        t.Rotate(0, 60, 0);
                }
            }
            var delta = t.position - car.position;
            float d = delta.magnitude;
            b.cool -= dt;
            if (WeaponsLive && !jammed && valid && b.target >= 0 && b.cool <= 0)
            {
                var offset = opponent.position - t.position;
                if (offset.sqrMagnitude < 42 * 42 && Vector3.Dot(offset.normalized, t.forward) > .996f &&
                    Clear(t.position, opponent.position))
                {
                    Shot(i + 1, t.position, opponent.position);
                    b.cool = 1.06f + .07f * i;
                    if (HitRival(b.target, race ? 5 : 9))
                        b.kills++;
                }
            }
            if (respawn > 0)
                continue;
            if (d < 3.35f && impact < .1f)
            {
                if (race)
                {
                    float closing = Mathf.Clamp((speed - b.pace) * Mathf.Sign(b.progress - distance), 0, 36);
                    if (closing > 13 && b.progress > distance && b.guard <= 0)
                    {
                        Strike(i, (closing - 13) * 1.55f);
                        if (b.sleep > 0)
                        {
                            ramUntil = timer + 1.4f;
                            speed *= .92f;
                            continue;
                        }
                    }
                    float impulse = Mathf.Sign(b.progress - distance) * closing * .42f;
                    speed = Mathf.Max(0, speed - impulse - 1.8f);
                    b.pace = Mathf.Max(0, b.pace + impulse);
                    float push = Mathf.Sign(b.line - lane) * (3 + closing * .27f);
                    slide = Mathf.Clamp(slide - push, -18, 18);
                    b.sideSpeed += push;
                }
                else
                {
                    float hitSpeed = Vector3.Dot(delta.normalized, car.forward * speed - t.forward * (16 + i));
                    if (hitSpeed > 13 && b.guard <= 0)
                    {
                        Strike(i, Mathf.Min(52, (hitSpeed - 13) * 1.55f));
                        if (b.sleep > 0)
                        {
                            ramUntil = timer + 1.4f;
                            speed *= .9f;
                            continue;
                        }
                    }
                    speed *= .78f;
                }
                impact = .65f;
                wear = Mathf.Min(1, wear + .13f);
                Buzz();
                if (race)
                    lane = Mathf.Clamp(lane - Mathf.Sign(Vector3.Dot(delta, car.right)) * .8f, -9, 9);
            }
            if (b.guard <= 0 && d < nearest && Vector3.Dot(delta.normalized, car.forward) > (race ? .89f : .63f) &&
                Clear(t.position, car.position))
            {
                target = i;
                nearest = d;
            }
            if (WeaponsLive && !jammed && valid && b.target == -1 && d < 42 && b.cool <= 0 &&
                Vector3.Dot(-delta.normalized, t.forward) > .996f && Clear(t.position, car.position))
            {
                Shot(i + 1, t.position, car.position);
                bool heavy = i % 3 == 0 && d < 27;
                b.cool = heavy ? 3.8f : 2.4f + i * .08f;
                Hurt(b, race ? 4 : 7);
            }
        }
        if (target >= 0 && rivals[target].sleep > 0)
            target = -1;
        lockOn = -1;
        Arsenal(dt, target);
    }
}
