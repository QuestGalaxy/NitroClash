using UnityEngine;

public sealed partial class NitroDrive
{
    float roadYaw, surge, boostSeconds, gearChange;
    bool inWake, wasDrifting;
    int boostStage, gear;
    float brakeHeat, awardUntil;
    string award;
    bool PerfectRelease => chain >= .78f && chain <= 1.12f;
    void SkillBonus(float amount, string label)
    {
        fuel = Mathf.Min(100, fuel + amount);
        award = label;
        awardUntil = timer + .84f;
    }
    // Mirrors the left-hand ramp baked into SkullPass by preview/scenery.js.
    struct Flight
    {
        public bool ramp, launched;
        public float y, vy;
        public bool Step(float dt, float d, float lateral, float pace, float slip, bool hit)
        {
            float run = d - 282;
            if (run >= 0 && run < 12 && Mathf.Abs(lateral + 5) <= 3 && (ramp || (run < 1.8f && y == 0)))
            {
                ramp = true;
                y = run * .15f;
                vy = pace * .15f;
                return false;
            }
            if (ramp && run >= 12 && pace > 22) launched = true;
            ramp = false;
            if (hit) launched = false;
            vy -= 24 * dt;
            y = Mathf.Max(0, y + dt * vy);
            if (y > 0) return false;
            bool clean = launched && Mathf.Abs(slip) < 5;
            launched = false;
            vy = 0;
            return clean;
        }
    }
    Flight raceFlight;
    void ResetRacing()
    {
        roadYaw = surge = boostSeconds = gearChange = boostStage = 0;
        inWake = wasDrifting = false;
        gear = 1;
        raceFlight = default;
        brakeHeat = vertical = height = 0;
        awardUntil = -1;
    }

    void Transmission(float dt, bool boost)
    {
        surge = Mathf.Max(0, surge - dt);
        if (wasDrifting && !drift && chain >= .42f && grace > .3f)
        {
            surge = .42f + .15f * Mathf.Min(chain, 2);
            if (PerfectRelease && !brake && impact <= 0)
            {
                SkillBonus(9, "PERFECT +9");
                surge += .31f;
            }
            chain = grace = 0;
        }
        if (brake || impact > 0)
            surge = 0;
        wasDrifting = drift;
        boostSeconds = boost ? boostSeconds + dt : 0;
        boostStage = !boost ? 0 : boostSeconds >= 1.25f ? 3 : boostSeconds >= .55f ? 2 : 1;
        inWake = false;
        if (race && !brake && speed > 18)
            foreach (var b in rivals)
            {
                float gap = b.progress - distance;
                if (b.sleep <= 0 && b.pace > 18 && gap > 5 && gap < 26 && Mathf.Abs(lane - b.line) < 2.25f)
                {
                    inWake = true;
                    break;
                }
            }
        gearChange = Mathf.Max(0, gearChange - dt);
        float v = Mathf.Abs(speed);
        if (gear < 6 && v > gear * 11)
        {
            gear++;
            gearChange = .13f;
        }
        else if (gear > 1 && v < (gear - 1) * 11 - 2)
        {
            gear--;
            gearChange = .1f;
        }
    }

    float Turn(float d, float span)
    {
        return Vector3.SignedAngle(Heading(d), Heading(d + span), Vector3.up) * Mathf.Deg2Rad;
    }
    void DriveCircuit(float dt)
    {
        float curve = Turn(distance, 9) / 9;
        roadYaw = Mathf.Clamp(roadYaw + dt * (steer * (height > .25f ? .42f : 1) * Mathf.Min(1.64f, speed * .095f) * (drift ? 1.48f : 1) -
                                              (drift ? 4.65f : Mathf.Abs(input)<.08f ? 7.4f : 5.1f) * roadYaw - curve * speed * (drift ? .48f : .36f)),
                              -.65f, .65f);
        float grip = (drift ? steer * slide < 0 ? 7 : 3.95f : 13) * tyreGrip;
        slide = Mathf.Lerp(slide, speed * Mathf.Sin(roadYaw * (drift ? .76f : 1)), 1 - Mathf.Exp(-dt * grip));
        lane += slide * dt;
        if (Mathf.Abs(lane) > 9.35f)
        {
            lane = Mathf.Sign(lane) * 9.3f;
            slide *= -.23f;
            roadYaw = -Mathf.Sign(lane) * .09f;
            if (impact <= 0)
            {
                speed *= 1 - Mathf.Clamp(Mathf.Abs(slide) * .052f, .018f, .21f);
                impact = .7f;
            }
        }
        distance +=
            dt * Mathf.Sqrt(Mathf.Max(0, speed * speed - slide * slide)) / Mathf.Clamp(1 - curve * lane, .8f, 1.2f);
        if (raceFlight.Step(dt, Mathf.Repeat(distance, path.length), lane, speed, slide, impact > 0))
            SkillBonus(18, "LANDING +18");
        height = raceFlight.y;
        vertical = raceFlight.vy;
    }

    static float Occupancy(float gap, float delta, float offset)
    {
        if (gap < -4 || gap > 28)
            return 0;
        float crossing = Mathf.Abs(offset) > .65f && offset * delta < 0 ? .48f : 0;
        return (Mathf.Max(0, 3.6f - Mathf.Abs(delta)) * .34f + crossing) * (28 - Mathf.Max(0, gap));
    }
    void RaceOpponent(Rival b, int i, float dt, bool jammed)
    {
        float bend = Turn(b.progress + 6, 32);
        float best = float.PositiveInfinity, goal = b.line;
        for (int line = -6; line <= 6; line += 3)
        {
            float cost =
                Mathf.Abs(line - b.line) * .62f + Mathf.Abs(line - Mathf.Clamp(bend * 12, -5, 5) - (i % 3 - 1) * 1.6f);
            if (respawn <= 0)
                cost += Occupancy(distance - b.progress, line - lane, b.line - lane);
            foreach (var other in rivals)
                if (other != b && other.sleep <= 0)
                    cost += Occupancy(other.progress - b.progress, line - other.line, b.line - other.line);
            if (cost < best)
            {
                best = cost;
                goal = line;
            }
        }
        bool boost =
            !jammed && Mathf.Abs(bend) < .24f && Mathf.Abs(goal - b.line) < 2 && b.reserve > (b.push ? 1 : 44 + i * 4);
        b.reserve = Mathf.Clamp(b.reserve + dt * (boost ? -35 : 2.5f), 0, 100);
        b.push = boost;
        float targetSpeed =
            jammed ? 12 : 44 + (i + 1) * .68f - Mathf.Max(0, Mathf.Abs(bend) - .38f) * 13 + (boost ? 20 : 0);
        b.pace = Mathf.MoveTowards(b.pace, targetSpeed, dt * (targetSpeed < b.pace ? 42 : boost ? 32 : 17));
        b.sideSpeed = Mathf.Lerp(b.sideSpeed, Mathf.Clamp((goal - b.line) * 3, -11, 11), dt * 6);
        b.line = Mathf.Clamp(b.line + b.sideSpeed * dt, -8.9f, 8.9f);
        b.progress += dt * Mathf.Sqrt(Mathf.Max(0, b.pace * b.pace - b.sideSpeed * b.sideSpeed)) /
                      Mathf.Clamp(1 - Turn(b.progress, 9) / 9 * b.line, .8f, 1.2f);
        var h = Heading(b.progress);
        b.jump.Step(dt, Mathf.Repeat(b.progress, path.length), b.line, b.pace, b.sideSpeed, false);
        b.root.position = Sample(b.progress) + Vector3.Cross(Vector3.up, h) * b.line + Vector3.up * b.jump.y;
        b.root.rotation =
            Quaternion.LookRotation(h) *
            Quaternion.Euler(0, Mathf.Atan2(b.sideSpeed, Mathf.Max(10, b.pace)) * Mathf.Rad2Deg, -b.sideSpeed * .22f);
    }
}
