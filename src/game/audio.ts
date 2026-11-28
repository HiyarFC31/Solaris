import type { VehicleType, WeaponId } from './types';

export interface ContinuousAudioOpts {
  vehicleType?: VehicleType;
  coastFactor?: number;
  nightFactor?: number;
  heliFactor?: number;
}

export class ProceduralAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private engineOsc: OscillatorNode | null = null;
  private engineSubOsc: OscillatorNode | null = null;
  private engineHarmOsc: OscillatorNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private engineGain: GainNode | null = null;
  private roadGain: GainNode | null = null;
  private jetTurbineOsc: OscillatorNode | null = null;
  private jetTurbineGain: GainNode | null = null;
  private jetRoarGain: GainNode | null = null;
  private sirenOsc: OscillatorNode | null = null;
  private sirenGain: GainNode | null = null;
  private driftGain: GainNode | null = null;
  private rainGain: GainNode | null = null;
  private waveGain: GainNode | null = null;
  private waveFilter: BiquadFilterNode | null = null;
  private nightGain: GainNode | null = null;
  private heliGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted = false;
  private unlocked = false;

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(mute: boolean): void {
    this.muted = mute;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(mute ? 0 : 0.48, this.ctx.currentTime, 0.04);
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  public suspend(): void {
    if (this.ctx && this.ctx.state === 'running') {
      void this.ctx.suspend();
    }
  }

  public resume(): void {
    if (this.ctx && this.ctx.state === 'suspended' && !this.muted) {
      void this.ctx.resume();
    }
  }

  public unlock(): void {
    if (this.unlocked && this.ctx) {
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.48;
      this.masterGain.connect(this.ctx.destination);

      // Shared white noise buffer for gunshots, explosions, footsteps, waves, and jet roar
      const len = this.ctx.sampleRate * 2.0;
      this.noiseBuffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = Math.random() * 2 - 1;
      }

      // 1. Multi-harmonic vehicle engine synth with dynamic lowpass formant filter
      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0;
      this.engineFilter = this.ctx.createBiquadFilter();
      this.engineFilter.type = 'lowpass';
      this.engineFilter.frequency.value = 260;
      this.engineFilter.Q.value = 1.4;

      this.engineOsc = this.ctx.createOscillator();
      this.engineOsc.type = 'sawtooth';
      this.engineOsc.frequency.value = 55;

      this.engineSubOsc = this.ctx.createOscillator();
      this.engineSubOsc.type = 'triangle';
      this.engineSubOsc.frequency.value = 27.5;

      this.engineHarmOsc = this.ctx.createOscillator();
      this.engineHarmOsc.type = 'sawtooth';
      this.engineHarmOsc.frequency.value = 82.5;
      const harmGain = this.ctx.createGain();
      harmGain.gain.value = 0.35;

      this.engineOsc.connect(this.engineFilter);
      this.engineSubOsc.connect(this.engineFilter);
      this.engineHarmOsc.connect(harmGain);
      harmGain.connect(this.engineFilter);
      this.engineFilter.connect(this.engineGain);
      this.engineGain.connect(this.masterGain);
      this.engineOsc.start();
      this.engineSubOsc.start();
      this.engineHarmOsc.start();

      // 2. Aircraft turbine whine oscillator
      this.jetTurbineGain = this.ctx.createGain();
      this.jetTurbineGain.gain.value = 0;
      this.jetTurbineOsc = this.ctx.createOscillator();
      this.jetTurbineOsc.type = 'sine';
      this.jetTurbineOsc.frequency.value = 480;
      this.jetTurbineOsc.connect(this.jetTurbineGain);
      this.jetTurbineGain.connect(this.masterGain);
      this.jetTurbineOsc.start();

      // 3. Continuous police siren synth
      this.sirenGain = this.ctx.createGain();
      this.sirenGain.gain.value = 0;
      this.sirenOsc = this.ctx.createOscillator();
      this.sirenOsc.type = 'triangle';
      this.sirenOsc.frequency.value = 640;
      this.sirenOsc.connect(this.sirenGain);
      this.sirenGain.connect(this.masterGain);
      this.sirenOsc.start();

      if (this.noiseBuffer) {
        // 4. Tire screech loop
        const driftSrc = this.ctx.createBufferSource();
        driftSrc.buffer = this.noiseBuffer;
        driftSrc.loop = true;
        const bp = this.ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = 1480;
        bp.Q.value = 5.2;
        this.driftGain = this.ctx.createGain();
        this.driftGain.gain.value = 0;
        driftSrc.connect(bp);
        bp.connect(this.driftGain);
        this.driftGain.connect(this.masterGain);
        driftSrc.start();

        // 5. Tire-on-asphalt rolling road rumble
        const roadSrc = this.ctx.createBufferSource();
        roadSrc.buffer = this.noiseBuffer;
        roadSrc.loop = true;
        const roadLp = this.ctx.createBiquadFilter();
        roadLp.type = 'lowpass';
        roadLp.frequency.value = 220;
        this.roadGain = this.ctx.createGain();
        this.roadGain.gain.value = 0;
        roadSrc.connect(roadLp);
        roadLp.connect(this.roadGain);
        this.roadGain.connect(this.masterGain);
        roadSrc.start();

        // 6. Jet exhaust / wind roar
        const jetSrc = this.ctx.createBufferSource();
        jetSrc.buffer = this.noiseBuffer;
        jetSrc.loop = true;
        const jetLp = this.ctx.createBiquadFilter();
        jetLp.type = 'bandpass';
        jetLp.frequency.value = 340;
        jetLp.Q.value = 0.7;
        this.jetRoarGain = this.ctx.createGain();
        this.jetRoarGain.gain.value = 0;
        jetSrc.connect(jetLp);
        jetLp.connect(this.jetRoarGain);
        this.jetRoarGain.connect(this.masterGain);
        jetSrc.start();

        // 7. Rain ambience loop
        const rainSrc = this.ctx.createBufferSource();
        rainSrc.buffer = this.noiseBuffer;
        rainSrc.loop = true;
        const rainLp = this.ctx.createBiquadFilter();
        rainLp.type = 'lowpass';
        rainLp.frequency.value = 1350;
        const rainHp = this.ctx.createBiquadFilter();
        rainHp.type = 'highpass';
        rainHp.frequency.value = 280;
        this.rainGain = this.ctx.createGain();
        this.rainGain.gain.value = 0;
        rainSrc.connect(rainHp);
        rainHp.connect(rainLp);
        rainLp.connect(this.rainGain);
        this.rainGain.connect(this.masterGain);
        rainSrc.start();

        // 8. Konyaaltı Mediterranean ocean waves ambience
        const waveSrc = this.ctx.createBufferSource();
        waveSrc.buffer = this.noiseBuffer;
        waveSrc.loop = true;
        this.waveFilter = this.ctx.createBiquadFilter();
        this.waveFilter.type = 'lowpass';
        this.waveFilter.frequency.value = 360;
        this.waveGain = this.ctx.createGain();
        this.waveGain.gain.value = 0;
        waveSrc.connect(this.waveFilter);
        this.waveFilter.connect(this.waveGain);
        this.waveGain.connect(this.masterGain);
        waveSrc.start();

        // 9. Nighttime city breeze & subtle coastal air
        const nightSrc = this.ctx.createBufferSource();
        nightSrc.buffer = this.noiseBuffer;
        nightSrc.loop = true;
        const nightBp = this.ctx.createBiquadFilter();
        nightBp.type = 'bandpass';
        nightBp.frequency.value = 420;
        nightBp.Q.value = 0.8;
        this.nightGain = this.ctx.createGain();
        this.nightGain.gain.value = 0;
        nightSrc.connect(nightBp);
        nightBp.connect(this.nightGain);
        this.nightGain.connect(this.masterGain);
        nightSrc.start();

        // 10. Police helicopter rotor chop
        const heliSrc = this.ctx.createBufferSource();
        heliSrc.buffer = this.noiseBuffer;
        heliSrc.loop = true;
        const heliLp = this.ctx.createBiquadFilter();
        heliLp.type = 'lowpass';
        heliLp.frequency.value = 185;
        this.heliGain = this.ctx.createGain();
        this.heliGain.gain.value = 0;
        heliSrc.connect(heliLp);
        heliLp.connect(this.heliGain);
        this.heliGain.connect(this.masterGain);
        heliSrc.start();
      }

      this.unlocked = true;
    } catch {
      // AudioContext blocked or unavailable
    }
  }

  public updateContinuous(
    inVehicle: boolean,
    speedNorm: number,
    drifting: boolean,
    sirenIntensity: number,
    time: number,
    paused: boolean,
    rainIntensity = 0,
    opts?: ContinuousAudioOpts,
  ): void {
    if (
      !this.ctx ||
      !this.engineGain ||
      !this.engineOsc ||
      !this.engineSubOsc ||
      !this.sirenGain ||
      !this.sirenOsc
    ) {
      return;
    }
    const now = this.ctx.currentTime;
    if (paused) {
      this.engineGain.gain.setTargetAtTime(0, now, 0.05);
      this.sirenGain.gain.setTargetAtTime(0, now, 0.05);
      if (this.driftGain) this.driftGain.gain.setTargetAtTime(0, now, 0.05);
      if (this.rainGain) this.rainGain.gain.setTargetAtTime(0, now, 0.08);
      if (this.roadGain) this.roadGain.gain.setTargetAtTime(0, now, 0.06);
      if (this.jetTurbineGain) this.jetTurbineGain.gain.setTargetAtTime(0, now, 0.06);
      if (this.jetRoarGain) this.jetRoarGain.gain.setTargetAtTime(0, now, 0.06);
      if (this.waveGain) this.waveGain.gain.setTargetAtTime(0, now, 0.12);
      if (this.nightGain) this.nightGain.gain.setTargetAtTime(0, now, 0.12);
      if (this.heliGain) this.heliGain.gain.setTargetAtTime(0, now, 0.08);
      return;
    }

    const vType = opts?.vehicleType ?? 'sedan';
    const isPlane = vType === 'jet' || vType === 'airliner';
    const isBoat = vType === 'speedboat' || vType === 'yacht' || vType === 'gulet' || vType === 'ship';
    const isMoto = vType === 'motorcycle';
    const isSport = vType === 'sports';

    if (inVehicle) {
      if (isPlane) {
        // Aircraft turbine whine + afterburner roar instead of piston car engine
        this.engineGain.gain.setTargetAtTime(0, now, 0.06);
        if (this.roadGain) this.roadGain.gain.setTargetAtTime(0, now, 0.06);
        if (this.jetTurbineOsc && this.jetTurbineGain) {
          const turbineHz = (vType === 'jet' ? 520 : 380) + speedNorm * (vType === 'jet' ? 880 : 540);
          this.jetTurbineOsc.frequency.setTargetAtTime(turbineHz, now, 0.08);
          this.jetTurbineGain.gain.setTargetAtTime(0.025 + speedNorm * 0.045, now, 0.08);
        }
        if (this.jetRoarGain) {
          this.jetRoarGain.gain.setTargetAtTime(0.04 + speedNorm * 0.14, now, 0.08);
        }
      } else if (isBoat) {
        // Marine outboard / yacht / ship diesel propulsion + hull water wake wash
        if (this.jetTurbineGain) this.jetTurbineGain.gain.setTargetAtTime(0, now, 0.08);
        if (this.jetRoarGain) this.jetRoarGain.gain.setTargetAtTime(0, now, 0.08);
        if (this.roadGain) this.roadGain.gain.setTargetAtTime(0, now, 0.06);

        const baseHz = vType === 'ship' ? 30 : vType === 'gulet' ? 38 : vType === 'yacht' ? 46 : 58;
        const spanHz = vType === 'ship' ? 36 : vType === 'gulet' ? 52 : vType === 'yacht' ? 82 : 122;
        const freq = baseHz + speedNorm * spanHz;
        this.engineOsc.frequency.setTargetAtTime(freq, now, 0.08);
        this.engineSubOsc.frequency.setTargetAtTime(freq * 0.5, now, 0.08);
        if (this.engineHarmOsc) {
          this.engineHarmOsc.frequency.setTargetAtTime(freq * 1.33, now, 0.08);
        }
        if (this.engineFilter) {
          const cutoff = (vType === 'ship' ? 145 : vType === 'gulet' ? 175 : 230) + speedNorm * 420;
          this.engineFilter.frequency.setTargetAtTime(cutoff, now, 0.08);
        }
        this.engineGain.gain.setTargetAtTime(0.045 + speedNorm * 0.075, now, 0.08);
      } else {
        if (this.jetTurbineGain) this.jetTurbineGain.gain.setTargetAtTime(0, now, 0.08);
        if (this.jetRoarGain) this.jetRoarGain.gain.setTargetAtTime(0, now, 0.08);

        // Simulated 5-speed automatic transmission RPM curve for authentic acceleration shifts
        const gears = 5;
        const scaled = Math.min(0.999, speedNorm * gears);
        const gearIdx = Math.floor(scaled);
        const gearFrac = scaled - gearIdx;
        const rpmNorm = gearIdx === 0 ? speedNorm * 2.2 : 0.36 + gearFrac * 0.64;

        const baseHz = isMoto ? 72 : isSport ? 54 : 44;
        const spanHz = isMoto ? 165 : isSport ? 128 : 96;
        const freq = baseHz + Math.min(1, rpmNorm) * spanHz;
        this.engineOsc.frequency.setTargetAtTime(freq, now, 0.05);
        this.engineSubOsc.frequency.setTargetAtTime(freq * 0.5, now, 0.05);
        if (this.engineHarmOsc) {
          this.engineHarmOsc.frequency.setTargetAtTime(freq * (isMoto ? 1.5 : 1.498), now, 0.05);
        }
        if (this.engineFilter) {
          const cutoff = (isMoto ? 340 : isSport ? 290 : 210) + speedNorm * 640;
          this.engineFilter.frequency.setTargetAtTime(cutoff, now, 0.06);
        }
        this.engineGain.gain.setTargetAtTime(0.068 + speedNorm * 0.085, now, 0.06);

        if (this.roadGain) {
          this.roadGain.gain.setTargetAtTime(speedNorm > 0.12 ? (speedNorm - 0.12) * 0.055 : 0, now, 0.08);
        }
      }
    } else {
      this.engineGain.gain.setTargetAtTime(0, now, 0.06);
      if (this.roadGain) this.roadGain.gain.setTargetAtTime(0, now, 0.06);
      if (this.jetTurbineGain) this.jetTurbineGain.gain.setTargetAtTime(0, now, 0.06);
      if (this.jetRoarGain) this.jetRoarGain.gain.setTargetAtTime(0, now, 0.06);
    }

    if (this.driftGain) {
      this.driftGain.gain.setTargetAtTime(
        inVehicle && !isPlane && !isBoat && drifting && speedNorm > 0.25 ? 0.085 : 0,
        now,
        0.04,
      );
    }

    if (this.rainGain) {
      const targetRain =
        rainIntensity > 0.02 ? (inVehicle ? 0.03 : 0.062) * Math.min(1, rainIntensity) : 0;
      this.rainGain.gain.setTargetAtTime(targetRain, now, 0.25);
    }

    // Konyaaltı ocean surf swell & hull wake rush when boating
    if (this.waveGain && this.waveFilter) {
      const coast = opts?.coastFactor ?? 0;
      if (inVehicle && isBoat) {
        this.waveFilter.frequency.setTargetAtTime(280 + speedNorm * 620, now, 0.1);
        this.waveGain.gain.setTargetAtTime(0.032 + speedNorm * 0.075, now, 0.12);
      } else if (coast > 0.02) {
        const swell = 0.52 + 0.48 * Math.sin(time * 0.95);
        this.waveFilter.frequency.setTargetAtTime(240 + swell * 340, now, 0.12);
        this.waveGain.gain.setTargetAtTime(coast * (0.025 + swell * 0.042) * (inVehicle ? 0.45 : 1), now, 0.2);
      } else {
        this.waveGain.gain.setTargetAtTime(0, now, 0.2);
      }
    }

    // Subtle nighttime outdoor breeze
    if (this.nightGain) {
      const nightF = opts?.nightFactor ?? 0;
      const targetNight = !inVehicle && nightF > 0.35 ? (nightF - 0.35) * 0.024 : 0;
      this.nightGain.gain.setTargetAtTime(targetNight, now, 0.3);
    }

    // Police helicopter rhythmic rotor blade slap when close
    if (this.heliGain) {
      const heliF = opts?.heliFactor ?? 0;
      if (heliF > 0.02) {
        const chop = 0.45 + 0.55 * Math.max(0, Math.sin(time * 42));
        this.heliGain.gain.setTargetAtTime(heliF * 0.095 * chop, now, 0.02);
      } else {
        this.heliGain.gain.setTargetAtTime(0, now, 0.1);
      }
    }

    if (sirenIntensity > 0.02) {
      const wail = 630 + Math.sin(time * 6.5) * 235;
      this.sirenOsc.frequency.setTargetAtTime(wail, now, 0.03);
      this.sirenGain.gain.setTargetAtTime(0.048 * Math.min(1, sirenIntensity), now, 0.08);
    } else {
      this.sirenGain.gain.setTargetAtTime(0, now, 0.08);
    }
  }

  public playFootstep(surface: 'road' | 'sand' | 'mountain', sprinting: boolean): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;
    const now = this.ctx.currentTime;

    // 1. Sole heel-toe thud
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    const startHz = surface === 'sand' ? 95 : surface === 'mountain' ? 125 : 145;
    osc.frequency.setValueAtTime(startHz + Math.random() * 18, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.055);
    const og = this.ctx.createGain();
    og.gain.setValueAtTime(sprinting ? 0.085 : 0.052, now);
    og.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    osc.connect(og);
    og.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.065);

    // 2. Surface grit transient (sand crunch / gravel / asphalt tap)
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value =
      surface === 'sand' ? 1850 + Math.random() * 350 : surface === 'mountain' ? 1300 + Math.random() * 250 : 950;
    bp.Q.value = surface === 'sand' ? 1.1 : 2.1;
    const ng = this.ctx.createGain();
    const vol = (sprinting ? 0.095 : 0.058) * (surface === 'sand' ? 1.25 : 1);
    ng.gain.setValueAtTime(vol, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + (surface === 'sand' ? 0.085 : 0.048));
    src.connect(bp);
    bp.connect(ng);
    ng.connect(this.masterGain);
    src.start(now, Math.random() * 0.4, 0.1);
  }

  public playJump(): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(380, now);
    bp.frequency.exponentialRampToValueAtTime(920, now + 0.11);
    bp.Q.value = 1.4;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.09, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.masterGain);
    src.start(now);
    src.stop(now + 0.13);
  }

  public playLand(strength = 0.5): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;
    const now = this.ctx.currentTime;
    const clamped = Math.max(0.15, Math.min(1, strength));
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(110 + clamped * 35, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.12);
    const og = this.ctx.createGain();
    og.gain.setValueAtTime(0.14 + clamped * 0.2, now);
    og.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    osc.connect(og);
    og.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.14);

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 650;
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(0.1 + clamped * 0.14, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    src.connect(lp);
    lp.connect(ng);
    ng.connect(this.masterGain);
    src.start(now);
    src.stop(now + 0.12);
  }

  public playWeaponSwitch(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1120, now);
    osc.frequency.exponentialRampToValueAtTime(640, now + 0.032);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.09, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.045);
  }

  public playGunshot(weapon: WeaponId): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;
    if (weapon === 'unarmed') {
      this.playPunch();
      return;
    }
    if (weapon === 'knife') {
      this.playKnifeSlash();
      return;
    }
    const now = this.ctx.currentTime;

    // 1. Sharp supersonic crack transient
    const crack = this.ctx.createBufferSource();
    crack.buffer = this.noiseBuffer;
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = weapon === 'shotgun' ? 950 : 1550;
    const cg = this.ctx.createGain();
    cg.gain.setValueAtTime(weapon === 'shotgun' ? 0.42 : weapon === 'rifle' ? 0.34 : 0.25, now);
    cg.gain.exponentialRampToValueAtTime(0.001, now + 0.048);
    crack.connect(hp);
    hp.connect(cg);
    cg.connect(this.masterGain);
    crack.start(now);
    crack.stop(now + 0.05);

    // 2. Main propellant blast & urban echo tail
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(
      weapon === 'shotgun' ? 740 : weapon === 'rifle' ? 1050 : weapon === 'smg' ? 1480 : 1180,
      now,
    );
    filter.frequency.exponentialRampToValueAtTime(240, now + (weapon === 'shotgun' ? 0.34 : 0.24));
    filter.Q.value = weapon === 'shotgun' ? 0.55 : 0.95;

    const gain = this.ctx.createGain();
    const peak = weapon === 'shotgun' ? 0.56 : weapon === 'rifle' ? 0.44 : weapon === 'smg' ? 0.24 : 0.36;
    const dur = weapon === 'shotgun' ? 0.36 : weapon === 'rifle' ? 0.26 : weapon === 'smg' ? 0.14 : 0.22;
    gain.gain.setValueAtTime(peak, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(now);
    src.stop(now + dur);

    // 3. Chest-thumping chamber punch
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(weapon === 'shotgun' ? 148 : weapon === 'rifle' ? 175 : 195, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.095);
    const punchGain = this.ctx.createGain();
    punchGain.gain.setValueAtTime(weapon === 'shotgun' ? 0.48 : weapon === 'rifle' ? 0.36 : 0.26, now);
    punchGain.gain.exponentialRampToValueAtTime(0.001, now + 0.105);
    osc.connect(punchGain);
    punchGain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.11);

    // 4. Subtle metallic brass shell casing clink on pavement
    if (weapon !== 'shotgun') {
      const clink = this.ctx.createOscillator();
      clink.type = 'sine';
      const delay = 0.16 + Math.random() * 0.05;
      clink.frequency.setValueAtTime(3600 + Math.random() * 700, now + delay);
      const clinkG = this.ctx.createGain();
      clinkG.gain.setValueAtTime(0.001, now + delay);
      clinkG.gain.linearRampToValueAtTime(0.028, now + delay + 0.005);
      clinkG.gain.exponentialRampToValueAtTime(0.0005, now + delay + 0.045);
      clink.connect(clinkG);
      clinkG.connect(this.masterGain);
      clink.start(now + delay);
      clink.stop(now + delay + 0.05);
    }
  }

  public playPunch(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(165, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.095);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.34, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.105);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  public playKnifeSlash(): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;
    const now = this.ctx.currentTime;

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(2200, now);
    filter.frequency.exponentialRampToValueAtTime(4200, now + 0.08);
    filter.Q.value = 2.4;

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.24, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.11);

    src.connect(filter);
    filter.connect(g);
    g.connect(this.masterGain);
    src.start(now);
    src.stop(now + 0.11);

    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1180, now);
    osc.frequency.exponentialRampToValueAtTime(640, now + 0.09);
    const og = this.ctx.createGain();
    og.gain.setValueAtTime(0.09, now);
    og.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(og);
    og.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  public playReload(): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;
    const now = this.ctx.currentTime;
    // 3-stage tactical reload: mag eject -> mag seat thud -> slide rack snap
    [
      { t: 0, f1: 720, f2: 460, vol: 0.09, dur: 0.045 },
      { t: 0.16, f1: 240, f2: 110, vol: 0.14, dur: 0.065 },
      { t: 0.34, f1: 1380, f2: 780, vol: 0.11, dur: 0.055 },
    ].forEach((step) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(step.f1, now + step.t);
      osc.frequency.exponentialRampToValueAtTime(step.f2, now + step.t + step.dur);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(step.vol, now + step.t);
      g.gain.exponentialRampToValueAtTime(0.001, now + step.t + step.dur);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now + step.t);
      osc.stop(now + step.t + step.dur + 0.01);
    });
  }

  public playEmptyClick(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1320, now);
    osc.frequency.exponentialRampToValueAtTime(440, now + 0.03);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.12, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.035);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.04);
  }

  public playPurchase(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    [587.33, 880, 1174.66].forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * 0.05);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.15, now + idx * 0.05);
      g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.05 + 0.14);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now + idx * 0.05);
      osc.stop(now + idx * 0.05 + 0.15);
    });
  }

  public playExplosion(): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;
    const now = this.ctx.currentTime;

    // 1. Mid/low concussive blast + rumble decay
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1150, now);
    lp.frequency.exponentialRampToValueAtTime(85, now + 1.15);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.82, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 1.2);

    src.connect(lp);
    lp.connect(g);
    g.connect(this.masterGain);
    src.start(now);
    src.stop(now + 1.25);

    // 2. Sub-bass pressure shockwave
    const sub = this.ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(102, now);
    sub.frequency.exponentialRampToValueAtTime(22, now + 0.65);
    const sg = this.ctx.createGain();
    sg.gain.setValueAtTime(0.7, now);
    sg.gain.exponentialRampToValueAtTime(0.001, now + 0.68);
    sub.connect(sg);
    sg.connect(this.masterGain);
    sub.start(now);
    sub.stop(now + 0.7);

    // 3. Flying metallic debris crackle tail
    const deb = this.ctx.createBufferSource();
    deb.buffer = this.noiseBuffer;
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'bandpass';
    hp.frequency.value = 2600;
    hp.Q.value = 1.2;
    const dg = this.ctx.createGain();
    dg.gain.setValueAtTime(0.001, now + 0.08);
    dg.gain.linearRampToValueAtTime(0.18, now + 0.14);
    dg.gain.exponentialRampToValueAtTime(0.001, now + 0.85);
    deb.connect(hp);
    hp.connect(dg);
    dg.connect(this.masterGain);
    deb.start(now + 0.08);
    deb.stop(now + 0.88);
  }

  public playImpact(strength = 0.5): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;
    const now = this.ctx.currentTime;
    const s = Math.max(0.1, Math.min(1, strength));

    // Heavy body/chassis thud
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(125 + s * 45, now);
    osc.frequency.exponentialRampToValueAtTime(32, now + 0.14);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.14 + s * 0.28, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.16);

    // Metallic sheet-metal crunch transient
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1150 + s * 600;
    bp.Q.value = 1.6;
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(0.1 + s * 0.2, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    src.connect(bp);
    bp.connect(ng);
    ng.connect(this.masterGain);
    src.start(now);
    src.stop(now + 0.12);
  }

  public playHorn(pitchScale = 1, volumeScale = 1): void {
    if (!this.ctx || !this.masterGain || this.muted || volumeScale <= 0.02) return;
    const now = this.ctx.currentTime;
    const peakGain = Math.min(0.14, 0.1 * volumeScale);
    // Dual-tone European automotive horn (G4 + B4)
    [392.0 * pitchScale, 493.88 * pitchScale].forEach((freq) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, now);
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 1450;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(peakGain, now + 0.018);
      g.gain.setValueAtTime(peakGain, now + 0.2);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
      osc.connect(lp);
      lp.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.27);
    });
  }

  public playNpcVoiceChirp(
    role: 'pedestrian' | 'police' | 'gang',
    tone: 'casual' | 'panic' | 'combat' | 'radio' | 'traffic',
    pitchScale = 1,
    volumeScale = 1,
  ): void {
    if (!this.ctx || !this.masterGain || this.muted || volumeScale <= 0.02) return;
    const now = this.ctx.currentTime;

    if (role === 'police' || tone === 'radio') {
      // Police walkie-talkie squelch chirp + tactical beep
      const chirpNotes = tone === 'combat' ? [1420, 1780] : [1180, 1480];
      chirpNotes.forEach((freq, idx) => {
        if (!this.ctx || !this.masterGain) return;
        const t0 = now + idx * 0.065;
        const osc = this.ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t0);
        const g = this.ctx.createGain();
        const peak = 0.045 * volumeScale;
        g.gain.setValueAtTime(0.001, t0);
        g.gain.linearRampToValueAtTime(peak, t0 + 0.012);
        g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.06);
        osc.connect(g);
        g.connect(this.masterGain);
        osc.start(t0);
        osc.stop(t0 + 0.065);
      });
      return;
    }

    // Human vocal cadence syllables filtered through formant bandpass
    const isUrgent = tone === 'panic' || tone === 'combat' || tone === 'traffic';
    const basePitch = (role === 'gang' ? 148 : isUrgent ? 245 : 195) * pitchScale;
    const syllables = isUrgent ? [1.0, 1.24] : [1.0, 1.12, 0.94];
    const stepDur = isUrgent ? 0.08 : 0.095;

    syllables.forEach((mult, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const t0 = now + idx * stepDur;
      const osc = this.ctx.createOscillator();
      osc.type = isUrgent ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(basePitch * mult, t0);
      osc.frequency.exponentialRampToValueAtTime(basePitch * mult * (isUrgent ? 0.86 : 0.95), t0 + stepDur * 0.88);

      const formant = this.ctx.createBiquadFilter();
      formant.type = 'bandpass';
      formant.frequency.value = isUrgent ? 980 : 620;
      formant.Q.value = 2.6;

      const g = this.ctx.createGain();
      const peak = (isUrgent ? 0.068 : 0.046) * volumeScale;
      g.gain.setValueAtTime(0.001, t0);
      g.gain.linearRampToValueAtTime(peak, t0 + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + stepDur * 0.88);

      osc.connect(formant);
      formant.connect(g);
      g.connect(this.masterGain);
      osc.start(t0);
      osc.stop(t0 + stepDur * 0.92);
    });
  }

  public playPickup(isCash = false): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const notes = isCash ? [660, 880, 1175] : [523.25, 783.99];
    notes.forEach((f, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now + idx * 0.055);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, now + idx * 0.055);
      g.gain.linearRampToValueAtTime(0.15, now + idx * 0.055 + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.055 + 0.18);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now + idx * 0.055);
      osc.stop(now + idx * 0.055 + 0.2);
    });
  }

  public playDoorSlam(): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;
    const now = this.ctx.currentTime;
    // Heavy car door thump + metallic latch click
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(132, now);
    osc.frequency.exponentialRampToValueAtTime(36, now + 0.1);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.28, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.12);

    const click = this.ctx.createOscillator();
    click.type = 'square';
    click.frequency.setValueAtTime(980, now + 0.012);
    click.frequency.exponentialRampToValueAtTime(340, now + 0.032);
    const cg = this.ctx.createGain();
    cg.gain.setValueAtTime(0.05, now + 0.012);
    cg.gain.exponentialRampToValueAtTime(0.001, now + 0.038);
    click.connect(cg);
    cg.connect(this.masterGain);
    click.start(now + 0.012);
    click.stop(now + 0.042);
  }

  public playSplash(strength = 0.7): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;
    const now = this.ctx.currentTime;
    const s = Math.max(0.15, Math.min(1.2, strength));

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(750 + s * 350, now);
    bp.frequency.exponentialRampToValueAtTime(280, now + 0.24 * s);
    bp.Q.value = 1.1;

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.14 * s, now + 0.025);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.26 * s);

    src.connect(bp);
    bp.connect(g);
    g.connect(this.masterGain);
    src.start(now);
    src.stop(now + 0.28 * s);
  }

  public playGameOverStinger(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    [220, 196, 164.81, 130.81].forEach((f, i) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, now + i * 0.16);
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 600;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.14, now + i * 0.16);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.16 + 0.4);
      osc.connect(lp);
      lp.connect(g);
      g.connect(this.masterGain);
      osc.start(now + i * 0.16);
      osc.stop(now + i * 0.16 + 0.42);
    });
  }

  public dispose(): void {
    try {
      this.engineOsc?.stop();
      this.engineSubOsc?.stop();
      this.engineHarmOsc?.stop();
      this.jetTurbineOsc?.stop();
      this.sirenOsc?.stop();
      if (this.ctx && this.ctx.state !== 'closed') {
        void this.ctx.close();
      }
    } catch {
      // ignore cleanup errors
    }
  }
}
