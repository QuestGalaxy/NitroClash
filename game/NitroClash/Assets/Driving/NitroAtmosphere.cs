using UnityEngine;
using UnityEngine.Rendering;
using UnityEngine.Rendering.Universal;

// A single shared radial texture is used for tyre contact and additive light falloff.
public sealed partial class NitroDrive
{
    AudioSource beat, bass;
    AudioSource motor, fx, tyres, transmission, wind;
    AudioClip crunch;
    int previousGear;
    AudioClip gunshot, boom;
    Transform aura;
    Transform Contact(Transform parent, float width, float length)
    {
        var obj = GameObject.CreatePrimitive(PrimitiveType.Quad);
        Destroy(obj.GetComponent<Collider>());
        obj.name = "Contact";
        var mat = new Material(stages[0].shader) { renderQueue = 3001 };
        mat.SetFloat("_Light", 0);
        mat.SetFloat("_Write", 0);
        mat.SetTexture("_BaseMap", shadow);
        var r = obj.GetComponent<MeshRenderer>();
        r.sharedMaterial = mat;
        r.shadowCastingMode = ShadowCastingMode.Off;
        var mesh = obj.GetComponent<MeshFilter>().mesh;
        var c = new Color(0, 0, 0, .96f);
        mesh.colors = new[] { c, c, c, c };
        obj.transform.SetParent(parent, false);
        obj.transform.localPosition = new Vector3(0, .053f, 0);
        obj.transform.localRotation = Quaternion.Euler(90, 0, 0);
        obj.transform.localScale = new Vector3(width, length, 1);
        return obj.transform;
    }
    void PrepareAtmosphere()
    {
        var volume = gameObject.AddComponent<Volume>();
        volume.isGlobal = true;
        var bloom = volume.profile.Add<Bloom>(true);
        bloom.threshold.value = .92f;
        bloom.intensity.value = .36f;
        bloom.scatter.value = .56f;
        var grade = volume.profile.Add<ColorAdjustments>(true);
        grade.contrast.value = 11;
        grade.saturation.value = 8;
        var vignette = volume.profile.Add<Vignette>(true);
        vignette.intensity.value = .21f;
        vignette.smoothness.value = .41f;
        chase.GetUniversalAdditionalCameraData().renderPostProcessing = true;
        aura = Contact(car, 4.34f, 7.25f);
        foreach (var bot in rivals)
            Contact(bot.root, 4.25f, 6.7f);
        motor = gameObject.AddComponent<AudioSource>();
        fx = gameObject.AddComponent<AudioSource>();
        const int hz = 24000;
        AudioClip Sound(int kind, float duration)
        {
            int count = (int)(hz * duration);
            var sound = AudioClip.Create("Drive " + kind, count, 1, hz, false);
            float[] pcm = new float[count];
            var rng = new System.Random(77);
            float noise = 0;
            for (int i = 0; i < count; i++)
            {
                float t = (float)i / hz;
                noise = Mathf.Lerp(noise, (float)rng.NextDouble() * 2 - 1, kind == 1 ? .71f : .13f);
                if (kind == 4)
                    pcm[i] = noise * .94f * Mathf.Exp(-9 * t) + .23f * Mathf.Sin(t * 3217) * Mathf.Exp(-16 * t);
                else if (kind == 5)
                    pcm[i] = noise;
                else if (kind == 6)
                    pcm[i] = .45f * Mathf.Sin(2 * Mathf.PI * 162 * t) + .13f * Mathf.Sin(2 * Mathf.PI * 324 * t);
                else if (kind == 3)
                    pcm[i] = noise * .85f + .1f * Mathf.Sin(t * 2 * Mathf.PI * 731);
                else if (kind == 0)
                {
                    float p = 2 * Mathf.PI * 54 * t;
                    pcm[i] = .44f * Mathf.Sin(p) + .21f * Mathf.Sin(2 * p + .4f) + .11f * Mathf.Sin(p * 3) +
                             .06f * Mathf.Sin(p * 6) + noise * .15f;
                }
                else
                {
                    float u = t / duration;
                    pcm[i] = (.67f * noise + .32f * Mathf.Sin((kind == 1 ? 1440 : 570) * t * (1 - .46f * u))) *
                             Mathf.Exp(-u * 5);
                }
            }
            sound.SetData(pcm, 0);
            return sound;
        }
        tyres = gameObject.AddComponent<AudioSource>();
        tyres.clip = Sound(3, 1);
        tyres.volume = 0;
        tyres.loop = true;
        tyres.Play();
        motor.clip = Sound(0, 1);
        motor.loop = true;
        motor.volume = 0;
        motor.Play();
        gunshot = Sound(1, .22f);
        boom = Sound(2, .72f);
        crunch = Sound(4, .47f);
        beat = Rhythm(false);
        bass = Rhythm(true);
        wind = gameObject.AddComponent<AudioSource>();
        transmission = gameObject.AddComponent<AudioSource>();
        wind.clip = Sound(5, 2);
        transmission.clip = Sound(6, 1);
        wind.volume = transmission.volume = 0;
        wind.loop = transmission.loop = true;
        wind.Play();
        transmission.Play();
    }
    AudioSource Rhythm(bool accent)
    {
        const int hz = 24000, step = 6000;
        var clip = AudioClip.Create(accent ? "Voltage" : "Ignition", 32 * step, 1, hz, false);
        var data = new float[32 * step];
        var random = new System.Random(45);
        var keys = new[] { 55f, 55f, 65.406f, 49f };
        for (int i = 0; i < data.Length; i++)
        {
            int n = i / step;
            float t = (float)(i % step) / hz;
            float env = Mathf.Exp(-t * 14) * Mathf.Min(t * 260, 1);
            if (accent)
            {
                float hzNote = keys[n / 8] * (n % 3 == 0 ? 4 : 2);
                data[i] =
                    env * (.42f * Mathf.Sin(Mathf.PI * 2 * hzNote * t) + .22f * Mathf.Sin(Mathf.PI * 4 * hzNote * t));
            }
            else
            {
                float kick = n % 2 == 0 ? .64f * Mathf.Sin(2 * Mathf.PI * (49 * t + 1.55f * (1 - Mathf.Exp(-58 * t)))) *
                                              Mathf.Exp(-15 * t)
                                        : 0;
                float snare = (float)(random.NextDouble() - .5) * Mathf.Exp(-t * (n % 4 == 2 ? 20 : 85));
                data[i] =
                    kick + snare * (n % 4 == 2 ? .56f : .27f) + env * .3f * Mathf.Sin(Mathf.PI * 2 * keys[n / 8] * t);
            }
        }
        clip.SetData(data, 0);
        var source = gameObject.AddComponent<AudioSource>();
        source.clip = clip;
        source.loop = true;
        source.volume = 0;
        source.Play();
        return source;
    }
    void Engine()
    {
        tyres.mute = fx.mute = motor.mute = muted || paused || !Application.isFocused;
        var k = Mathf.Abs(speed);
        beat.mute = bass.mute = wind.mute = transmission.mute = motor.mute;
        bool finale=playing && race && distance>=(Laps-1)*path.length;
        beat.pitch = bass.pitch = Mathf.MoveTowards(beat.pitch, finale?1.18f:race?1.1f:1,Time.deltaTime*.18f);
        beat.volume = Mathf.MoveTowards(beat.volume, playing && !done ? .14f : 0, Time.deltaTime * .38f);
        bass.volume = beat.volume * ((finale?.51f:.23f) + boostStage * .29f + (slipping ? .48f : 0));
        wind.volume = motor.volume * (.024f * k + boostStage * .22f);
        wind.pitch = .62f + k * .019f;
        transmission.pitch = .58f + k * .021f + boostStage * .12f;
        transmission.volume = motor.volume * (.085f + .081f * boostStage);
        if (previousGear != gear && gear > 1 && playing && !done)
            fx.PlayOneShot(crunch, .13f);
        previousGear = gear;
        tyres.pitch = dirt ? .49f : slipping ? 1.25f : .85f;
        tyres.volume = Mathf.MoveTowards(tyres.volume,
                                         motor.volume > 0 && height < .15f ? Mathf.Clamp01(k / 24) * (slipping ? .42f
                                                                                                      : dirt   ? .24f
                                                                                                               : .047f)
                                                                           : 0,
                                         Time.deltaTime * 3);
        motor.pitch =
            Mathf.MoveTowards(motor.pitch,
                              .85f + Mathf.Min(1.36f, k * .028f) + Mathf.Clamp(k - 11 * (gear - 1), 0, 15) * .044f +
                                  boostStage * .075f - gearChange * 2.3f,
                              Time.deltaTime * 4.8f);
        motor.volume = playing && !done && respawn <= 0 ? .11f + Mathf.Min(.15f, k * .003f) : 0;
    }
}
