using UnityEngine;

public sealed partial class NitroDrive
{
    int lockOn = -1;
    readonly Transform[] drops = new Transform[18];
    readonly float[] waits = new float[18];
    readonly TrailRenderer[] tracks = new TrailRenderer[2];
    Texture2D map;
    void PrepareRoad()
    {
        for (int i = 0; i < drops.Length; i++)
        {
            drops[i] = Fx(i % 3 == 0 ? "Repair" : "Nitrous",
                          i % 3 == 0 ? new Color(.28f, 1, .05f) : new Color(.01f, .71f, 1), PrimitiveType.Cube);
            drops[i].localScale = Vector3.one * .82f;
        }
        var m = new Material(stages[0].shader) { renderQueue = 3002 };
        m.SetFloat("_Light", 0);
        m.SetFloat("_Write", 0);
        for (int i = 0; i < 2; i++)
        {
            var go = new GameObject("Tyre tracks");
            var t = tracks[i] = go.AddComponent<TrailRenderer>();
            t.emitting = false;
            t.time = 2.5f;
            t.sharedMaterial = m;
            t.alignment = LineAlignment.TransformZ;
            t.widthMultiplier = .32f;
            t.startColor = new Color(.012f, .008f, .01f, .76f);
            t.endColor = new Color(.025f, .02f, .03f, 0);
            t.minVertexDistance = .21f;
        }
        map = new Texture2D(160, 128, TextureFormat.RGBA32, false);
    }
    void ResetRoad()
    {
        foreach (var p in drops)
            p.gameObject.SetActive(false);
        foreach (var t in tracks)
        {
            t.emitting = false;
            t.Clear();
        }
        lockOn = -1;
        drumRoot.SetActive(false);
        ClearThreats();
    }
    Vector2 MapPoint(Vector3 p) => new Vector2(80 + p.z * .31f, 64 + (p.x - (race ? 160 : 0)) * .31f);
    void Deploy()
    {
        if (!race)
        {
            System.Array.Clear(smashed, 0, smashed.Length);
            DrawDrums();
            drumRoot.SetActive(true);
        }
        var pixels = new Color32[160 * 128];
        for (int j = 0; j < pixels.Length; j++)
            pixels[j] = new Color(.027f, .011f, .04f, .72f);
        void Stamp(Vector2 v, int r)
        {
            int x = (int)v.x, y = (int)v.y;
            for (int i = -r; i <= r; i++)
                for (int k = -r; k <= r; k++)
                    pixels[(y + i) * 160 + x + k] = new Color(.8f, .75f, .71f, .82f);
        }
        if (race)
        {
            foreach (var p in path.samples)
                Stamp(MapPoint(p), 1);
        }
        else
            foreach (var b in stage.data.buildings)
                Stamp(MapPoint(new Vector3(b.z, 0, b.x)), 3);
        map.SetPixels32(pixels);
        map.Apply();
        for (int i = 0; i < (race ? 18 : 12); i++)
        {
            var p = drops[i];
            p.gameObject.SetActive(true);
            waits[i] = 0;
            float d = path.length * (i + .72f) / 18;
            p.position = race ? Sample(d) + Vector3.Cross(Vector3.up, Heading(d)) * (((i + 1) % 3 - 1) * 5)
                              : Quaternion.Euler(0, i * 30, 0) * Vector3.forward * (i % 2 == 0 ? 125 : 70);
        }
    }
    void RoadTick(float dt)
    {
        if (!race)
            TestDrums();
        for (int i = 0; i < 2; i++)
        {
            var t = tracks[i];
            var p = car.TransformPoint((i * 2 - 1) * .99f, 0, -1.43f);
            p.y = .062f;
            t.transform.SetPositionAndRotation(p, Quaternion.Euler(90, car.eulerAngles.y, 0));
            t.emitting = slipping && speed > 9 && respawn <= 0 && height < .15f;
        }
        for (int i = 0; i < (race ? 18 : 12); i++)
        {
            var t = drops[i];
            if ((waits[i] -= dt) > 0)
                continue;
            t.gameObject.SetActive(true);
            var p = t.position;
            p.y = 1.36f + .17f * Mathf.Sin(timer * 3 + i);
            t.position = p;
            t.rotation = Quaternion.Euler(45, timer * 104, 45);
            if (!pureRace && i % 3 == 1)
            {
                if (weapon == 0 && respawn <= 0 && (p - car.position).sqrMagnitude < 9)
                    weapon = 1 + (i / 3 + (int)timer) % 3;
                else
                {
                    var bot = rivals.Find(b => !b.armedPower && b.sleep <= 0 && (p - b.root.position).sqrMagnitude < 9);
                    if (bot == null) continue;
                    bot.armedPower = true;
                }
                waits[i] = race ? 3 : 6;
                t.gameObject.SetActive(false);
                continue;
            }
            if (respawn <= 0 && (p - car.position).sqrMagnitude < 9)
            {
                waits[i] = race ? 4 : 7;
                t.gameObject.SetActive(false);
                if (i % 3 == 0)
                {
                    wear = 0;
                    hp = Mathf.Min(100, hp + 55);
                }
                else
                    fuel = Mathf.Min(100, fuel + 55);
            }
        }
    }
    void Radar()
    {
        var rect = new Rect(751, 16, 121, 96.8f);
        Image(rect, map, Color.white);
        void Dot(Vector3 pos, float size, Color color)
        {
            var v = MapPoint(pos);
            Image(new Rect(rect.x + v.x * rect.width / 160 - size / 2, rect.yMax - v.y * rect.height / 128 - size / 2,
                           size, size),
                  disc, color);
        }
        foreach (var b in rivals)
            if (b.sleep <= 0)
                Dot(b.root.position, 5, new Color(1, .18f, .17f));
        Dot(car.position, 8, gold);
        if (lockOn < 0 || rivals[lockOn].sleep > 0)
            return;
        var rival = rivals[lockOn];
        var q = chase.WorldToScreenPoint(rival.root.position + Vector3.up * 3.6f);
        var pos = ToHud(q);
        if (q.z < 0 || pos.y < 75 || pos.y > 295)
            return;
        Box(new Rect(pos.x - 29, pos.y, 58, 6), ink);
        Box(new Rect(pos.x - 28, pos.y + 1, rival.hp * .56f, 4), gold);
    }
}
