using UnityEngine;

public sealed partial class NitroDrive
{
    const int Laps=4;
    float swing, chaseBank, dust;
    readonly GameObject[] barriers=new GameObject[2];
    readonly float[] gateAt={478,944};
    bool gatesArmed;
    float takedownTime;
    readonly Transform[] turbines = new Transform[2];
    void MountTurbine(int index)
    {
        if (turbines[index]) return;
        var hub = turbines[index] = new GameObject("Extraction fan").transform;
        hub.SetParent(stages[0].transform);
        hub.rotation = Quaternion.LookRotation(Heading(751.16f));
        hub.position = Sample(751.16f) + hub.right * (index == 0 ? -6 : 6) + Vector3.up * 15.6f;
        for (int j = 0; j < 3; j++)
        {
            var vane = GameObject.CreatePrimitive(PrimitiveType.Cube);
            Destroy(vane.GetComponent<Collider>());
            vane.transform.SetParent(hub, false);
            vane.transform.localRotation = Quaternion.Euler(12, 0, j * 60);
            vane.transform.localScale = new Vector3(7.4f, .64f, .14f);
            vane.GetComponent<Renderer>().sharedMaterial = Surface("Turbine", new Color(.55f, .29f, .11f), .7f);
        }
    }
    void ResetBarriers()
    {
        gatesArmed=false;
        for(int i=0;i<2;i++) {
            MountTurbine(i);
            if(!barriers[i]) {
                var root=barriers[i]=new GameObject("Final lap barrier");
                root.transform.SetParent(stages[0].transform);
                root.transform.rotation=Quaternion.LookRotation(Heading(gateAt[i]));
                root.transform.position=Sample(gateAt[i])+root.transform.right*(i==0?-5:5);
                for(int j=0;j<8;j++){
                    var part=GameObject.CreatePrimitive(PrimitiveType.Cube);
                    Destroy(part.GetComponent<Collider>());
                    part.transform.SetParent(root.transform,false);
                    part.transform.localPosition=new Vector3((j-3.5f)*.5f,.72f,0);
                    part.transform.localScale=new Vector3(.5f,1.44f,.55f);
                    part.GetComponent<Renderer>().sharedMaterial=Surface(j%2==0?"AmberGate":"BlackGate", j%2==0?new Color(1,.34f,.02f):Color.black);
                }
            }
            barriers[i].SetActive(false);
        }
    }
    void GateContact(float from,float to,float lateral,ref float pace)
    {
        if(from<(Laps-1)*path.length && to>=(Laps-1)*path.length && !gatesArmed){
            gatesArmed=true;
            foreach(var gate in barriers) gate.SetActive(true);
        }
        for(int i=0;i<2;i++){
            float line=(Laps-1)*path.length+gateAt[i];
            if(from<line && to>=line && barriers[i].activeSelf && Mathf.Abs(lateral-(i==0?-5:5))<2.7f){
                barriers[i].SetActive(false);
                pace*=.9f;
            }
        }
    }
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
    // Mirrors both launch ramps baked into SkullPass by preview/scenery.js.
    struct Flight
    {
        public bool ramp, launched;
        public float y, vy;
        public bool Step(float dt, float d, float lateral, float pace, float slip, bool hit)
        {
            bool high=d>600;
            float run = d - (high?748:282);
            float span=high?17:12, slope=high?.2f:.15f;
            if (run >= 0 && run < span && Mathf.Abs(lateral + (high?-5:5)) <= 3 && (ramp || (run < 1.8f && y == 0)))
            {
                ramp = true;
                y = run * slope;
                vy = pace * slope;
                return false;
            }
            if (ramp && run >= span && pace > 22) launched = true;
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
        swing=chaseBank=dust=0;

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
        bool counter=input*slide<0 && Mathf.Abs(input)>.08f;
        roadYaw = Mathf.Clamp(roadYaw + dt * (steer * (height > .25f ? .58f : counter?1.14f:1) * Mathf.Min(1.64f, speed * .095f) * (drift ? 1.48f : 1) -
                                              (counter?7.5f:drift ? 4.45f : Mathf.Abs(input)<.08f ? 9.8f : 5.1f) * roadYaw - curve * speed * (drift ? .48f : .36f)),
                              -.65f, .65f);
        float grip = (height>.25f?1.5f:counter?16:drift?3.7f:14) * tyreGrip;
        slide = Mathf.Lerp(slide, speed * Mathf.Sin(roadYaw * (drift ? .76f : 1)), 1 - Mathf.Exp(-dt * grip));
        lane += slide * dt;
        if (Mathf.Abs(lane) > 9.35f)
        {
            lane = Mathf.Sign(lane) * 9.3f;
            float wallSpeed=Mathf.Abs(slide);
            slide *= wallSpeed<6?-.06f:-.19f;
            roadYaw = -Mathf.Sign(lane) * (wallSpeed<6?.025f:.09f);
            if (impact <= 0)
            {
                speed *= 1 - Mathf.Clamp(wallSpeed*.009f,.009f,.18f);
                impact = wallSpeed<6?.16f:.4f;
            }
        }
        float from=distance;
        distance +=
            dt * Mathf.Sqrt(Mathf.Max(0, speed * speed - slide * slide)) / Mathf.Clamp(1 - curve * lane, .8f, 1.2f);
        if(from<(Laps-1)*path.length && distance>=(Laps-1)*path.length){
            SkillBonus(0,"FINAL LAP");
        }
        GateContact(from,distance,lane,ref speed);
        if (raceFlight.Step(dt, Mathf.Repeat(distance, path.length), lane, speed, slide, impact > 0))
            { SkillBonus(18, "LANDING +18"); surge=Mathf.Max(surge,.58f); }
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
            float at=Mathf.Repeat(b.progress,path.length);
            if(i==5 && at>680 && at<765) cost+=Mathf.Abs(line-5)*3;
            if(i==1) cost+=Mathf.Abs(line-Mathf.Clamp(bend*16,-5,5));
            for(int j=0;j<2;j++)
                if(barriers[j].activeSelf && gateAt[j]>at && gateAt[j]-at<52 && Mathf.Abs(line-(j==0?-5:5))<3) cost+=16;
            if (respawn <= 0)
                cost += (i==0?.45f:1f)*Occupancy(distance - b.progress, line - lane, b.line - lane);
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
            !jammed && Mathf.Abs(bend) < .24f && Mathf.Abs(goal - b.line) < 2 && b.reserve > (b.push ? 1 : i==4 || (i==6 && b.progress>(Laps-1)*path.length)?24:44+i*4);
        b.reserve = Mathf.Clamp(b.reserve + dt * (boost ? -35 : 2.5f), 0, 100);
        b.push = boost;
        float targetSpeed =
            jammed ? 12 : 44 + (i + 1) * .68f - Mathf.Max(0, Mathf.Abs(bend) - .38f) * 13 + (boost ? 20 : 0);
        b.pace = Mathf.MoveTowards(b.pace, targetSpeed, dt * (targetSpeed < b.pace ? 42 : boost ? 32 : 17));
        b.sideSpeed = Mathf.Lerp(b.sideSpeed, Mathf.Clamp((goal - b.line) * 3, -11, 11), dt * 6);
        b.line = Mathf.Clamp(b.line + b.sideSpeed * dt, -8.9f, 8.9f);
        float prior=b.progress;
        b.progress += dt * Mathf.Sqrt(Mathf.Max(0, b.pace * b.pace - b.sideSpeed * b.sideSpeed)) /
                      Mathf.Clamp(1 - Turn(b.progress, 9) / 9 * b.line, .8f, 1.2f);
        GateContact(prior,b.progress,b.line,ref b.pace);
        var h = Heading(b.progress);
        b.jump.Step(dt, Mathf.Repeat(b.progress, path.length), b.line, b.pace, b.sideSpeed, false);
        b.root.position = Sample(b.progress) + Vector3.Cross(Vector3.up, h) * b.line + Vector3.up * b.jump.y;
        b.root.rotation =
            Quaternion.LookRotation(h) *
            Quaternion.Euler(0, Mathf.Atan2(b.sideSpeed, Mathf.Max(10, b.pace)) * Mathf.Rad2Deg, -b.sideSpeed * .22f);
    }
}
