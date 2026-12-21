using UnityEngine;
using System.Collections.Generic;

public sealed partial class NitroDrive
{
    readonly Vector3[] drumSites = new Vector3[56];
    readonly bool[] smashed = new bool[56];
    readonly List<Vector3> drumVerts = new(4608), drumNormals = new(4608);
    readonly List<int> drumFaces = new(13200);
    readonly List<Color32> drumColors = new(4608);
    Mesh drumMesh;
    GameObject drumRoot;
    void PrepareDrums()
    {
        drumRoot = new GameObject("Roadside drums");
        drumMesh = new Mesh();
        drumMesh.MarkDynamic();
        drumRoot.AddComponent<MeshFilter>().sharedMesh = drumMesh;
        var mat = new Material(stages[0].shader);
        drumRoot.AddComponent<MeshRenderer>().sharedMaterial = mat;
        int index = 0;
        for (int i = -3; i <= 3; i++)
            for (int side = -1; side <= 1; side += 2)
                for (int k = -1; k <= 1; k += 2)
                {
                    float x = i * 50 + k * 18, z = side * 9.4f;
                    drumSites[index++] = new Vector3(z, 0, x);
                    drumSites[index++] = new Vector3(x, 0, z);
                }
    }
    void DrawDrums()
    {
        drumVerts.Clear();
        drumNormals.Clear();
        drumFaces.Clear();
        drumColors.Clear();
        for (int i = 0; i < drumSites.Length; i++)
        {
            if (smashed[i])
                continue;
            Vector3 center = drumSites[i];
            for (int k = 0; k < 7; k++)
            {
                int start = drumVerts.Count;
                float y = k switch {
                    0 => 0,
                    1 => .28f,
                    2 => .44f,
                    3 => .91f,
                    4 => 1.08f,
                    5 => 1.31f,
                    _ => 1.325f
                };
                var tint = k == 1 || k == 2 || k == 3 || k == 4 ? new Color32(255, 175, 33, 255)
                                                                : new Color32(173, 44, 15, 255);
                for (int j = 0; j < 10; j++)
                {
                    float a = j * Mathf.PI * .2f;
                    var n = new Vector3(Mathf.Cos(a), 0, Mathf.Sin(a));
                    drumVerts.Add(center + n * (k == 6 ? 0 : k == 0 || k == 5 ? .51f : .48f) + Vector3.up * y);
                    drumNormals.Add(k == 6 ? Vector3.up : n);
                    drumColors.Add(k == 6             ? new Color32(60, 44, 38, 255)
                                   : k == 2 || k == 3 ? new Color32(190, 42, 14, 255)
                                                      : tint);
                    if (k == 0)
                        continue;
                    int a0 = start + j, b0 = start + (j + 1) % 10;
                    if (k != 6)
                    {
                        drumFaces.Add(a0 - 10);
                        drumFaces.Add(a0);
                        drumFaces.Add(b0);
                        drumFaces.Add(a0 - 10);
                        drumFaces.Add(b0);
                        drumFaces.Add(b0 - 10);
                    }
                    else
                    {
                        drumFaces.Add(a0 - 10);
                        drumFaces.Add(a0);
                        drumFaces.Add(b0 - 10);
                    }
                }
            }
        }
        drumMesh.Clear();
        drumMesh.SetVertices(drumVerts);
        drumMesh.SetNormals(drumNormals);
        drumMesh.SetColors(drumColors);
        drumMesh.SetTriangles(drumFaces, 0);
    }
    void TestDrums()
    {
        bool changed = false;
        for (int i = 0; i < drumSites.Length; i++)
        {
            if (smashed[i])
                continue;
            Vector3 p = drumSites[i];
            bool player = respawn <= 0 && height < 1.15f && (p - position).sqrMagnitude < 3.35f;
            bool struck = player;
            if (!struck)
                foreach (var b in rivals)
                    if (b.sleep <= 0 && (p - b.root.position).sqrMagnitude < 3.35f)
                    {
                        struck = true;
                        break;
                    }
            if (!struck)
                continue;
            if (player)
            {
                speed *= .93f;
                impact = Mathf.Max(impact, .18f);
                fx.PlayOneShot(crunch, .35f);
            }
            smashed[i] = changed = true;
            if ((p - position).sqrMagnitude < 3600)
                Scatter(p, 7, player ? car.forward * speed * .26f : Vector3.zero);
        }
        if (changed)
            DrawDrums();
    }

    // One hostile projectile slot per driver, shared between mines and missiles.
    readonly Transform[] hostile = new Transform[7];
    readonly float[] timeLeft = new float[7], intent = new float[7];
    readonly int[] pursuit = new int[7];
    float warning, disabledUntil;
    void PrepareThreats()
    {
        for (int i = 0; i < 7; i++)
        {
            hostile[i] = Fx("Enemy tracer", new Color(1, .045f, .003f), PrimitiveType.Capsule);
        }
    }
    void ClearThreats()
    {
        warning = disabledUntil = -10;
        for (int i = 0; i < 7; i++)
        {
            timeLeft[i] = 0;
            intent[i] = 4 + i * .53f;
            hostile[i].gameObject.SetActive(false);
        }
    }
    void Hurt(Rival attacker, float amount)
    {
        if (!WeaponsLive || respawn > -4)
            return;
        hp = Mathf.Max(0, hp - amount);
        Buzz();
        if (amount >= 12) impact = .26f;
        if (hp > 0)
            return;
        attacker.kills++;
        respawn = 1.6f;
        Wreck(0, car.position);
        car.gameObject.SetActive(false);
        speed = 0;
        if (!race)
        {
            position = Vector3.back * 94;
            heading = height = vertical = 0;
        }
    }
    void Threats(float dt)
    {
        for (int i = 0; i < 7; i++)
        {
            var b = rivals[i];
            var t = b.root;
            var shot = hostile[i];
            if (timeLeft[i] <= 0)
            {
                if (!b.armedPower || b.sleep > 0 || stun[i] > 0 || timer < intent[i] || b.cool > 0)
                    continue;
                var at = t.position;
                var delta = car.position - at;
                bool live = respawn <= -1.8f;
                if (i % 3 == 1 && live && boostStage > 0 && timer > disabledUntil + 2 && delta.sqrMagnitude < 260 &&
                    Clear(at, car.position))
                {
                    b.armedPower = false;
                    disabledUntil = timer + .82f;
                    intent[i] = timer + 12;
                    b.cool = 1.25f;
                    Shot(i + 1, at, car.position);
                    fuel = Mathf.Max(0, fuel - 7);
                    continue;
                }
                if (i % 3 == 2 && live && delta.sqrMagnitude < 484 && Vector3.Dot(t.forward, delta) < -7 &&
                    Mathf.Abs(Vector3.Dot(t.right, delta)) < 3.5f && Clear(at, car.position))
                {
                    shot.position = at - t.forward * 3 + Vector3.up * .19f;
                    shot.rotation = Quaternion.identity;
                    shot.localScale = new Vector3(1.27f, .13f, 1.27f);
                    timeLeft[i] = 7;
                    pursuit[i] = -2;
                }
                else if (i % 3 == 0 && b.target != -2)
                {
                    if (b.target < 0 && !live)
                        continue;
                    var aim = (b.target < 0 ? car : rivals[b.target].root).position;
                    var ray = aim - at;
                    if (ray.sqrMagnitude < 324 || ray.sqrMagnitude > 4900 ||
                        Vector3.Dot(ray.normalized, t.forward) < .82f || !Clear(at, aim))
                        continue;
                    shot.position = at + Vector3.up * 1.1f + t.forward * 2.8f;
                    shot.up = ray.normalized;
                    shot.localScale = new Vector3(.21f, .92f, .21f);
                    timeLeft[i] = 1.8f;
                    pursuit[i] = b.target;
                    if (b.target == -1)
                        warning = timer + .82f;
                }
                else
                    continue;
                b.armedPower = false;
                shot.gameObject.SetActive(true);
                intent[i] = timer + 8;
                b.cool = 1.5f;
            }
            bool mine = pursuit[i] == -2;
            timeLeft[i] -= dt;
            if (!mine)
            {
                var lockTarget = pursuit[i] < 0 ? car : rivals[pursuit[i]].root;
                var dir = lockTarget.position + Vector3.up - shot.position;
                if (dir.sqrMagnitude > .04f)
                    shot.up = Vector3.RotateTowards(shot.up, dir.normalized, dt * 2.6f, 0);
                shot.position += shot.up * dt * 81;
                if (!race && Blocked(shot.position, 0))
                    timeLeft[i] = 0;
            }
            bool hit = false;
            if (!mine || timeLeft[i] < 6.8f)
            {
                var pos = shot.position;
                if (respawn <= -1.8f && (car.position - pos).sqrMagnitude < 7 && Clear(pos, car.position))
                {
                    Hurt(b, mine ? 28 : 24);
                    hit = true;
                }
                for (int j = 0; j < 7 && !hit; j++)
                {
                    var o = rivals[j];
                    if (j == i || o.sleep > 0 || o.guard > 0 || (o.root.position - pos).sqrMagnitude >= 7 ||
                        !Clear(pos, o.root.position))
                        continue;
                    if (HitRival(j, mine ? 42 : 36))
                        b.kills++;
                    hit = true;
                }
            }
            if (hit || timeLeft[i] <= 0)
            {
                if (hit)
                    Ignite(shot.position);
                timeLeft[i] = 0;
                shot.gameObject.SetActive(false);
            }
        }
    }
}
