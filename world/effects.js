// One shared bed of noise. Each brush takes a different slice and sweeps a filter across it.
export function effects() {
  let ctx, out, noise;
  let muted = false,
    lastStep = -1;

  function unlock() {
    try {
      if (!ctx || ctx.state === "closed") {
        const Audio = globalThis.AudioContext || globalThis.webkitAudioContext;
        if (!Audio) return;
        ctx = new Audio();
        out = ctx.createGain();
        out.gain.value = muted ? 0 : 0.55;
        out.connect(ctx.destination);
        noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
        const data = noise.getChannelData(0);
        for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
        lastStep = -1;
      }
      if (ctx.state !== "running") ctx.resume()?.catch(() => {});
    } catch {
      // Audio can be unavailable in embedded views. Keep the game playable.
    }
  }

  function mute(value) {
    muted = value;
    if (!out || ctx.state === "closed") return;
    out.gain.setTargetAtTime(muted ? 0 : 0.55, ctx.currentTime, 0.005);
  }

  function play(name) {
    if (muted || ctx?.state !== "running" || !noise) return;
    const now = ctx.currentTime;
    // Soft attack and a short tail keep even overlapping impacts free of clicks.
    function envelope(node, t, length, volume, attack) {
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(volume, t + attack);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + length);
      node.connect(gain);
      gain.connect(out);
    }
    function brush(from, to, length, volume, delay = 0, attack = 0.008, q = 0.9) {
      const t = now + delay;
      const source = ctx.createBufferSource();
      source.buffer = noise;
      const filter = ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.Q.value = q;
      filter.frequency.setValueAtTime(from, t);
      filter.frequency.exponentialRampToValueAtTime(to, t + length);
      source.connect(filter);
      envelope(filter, t, length, volume, attack);
      source.start(t, Math.random() * (noise.duration - length), length);
    }
    function pop(from, to, length, volume, delay = 0) {
      const t = now + delay;
      const source = ctx.createOscillator();
      source.frequency.setValueAtTime(from, t);
      source.frequency.exponentialRampToValueAtTime(to, t + length * 0.65);
      envelope(source, t, length, volume, 0.003);
      source.start(t);
      source.stop(t + length);
    }

    switch (name) {
      case "step":
        if (now - lastStep < 0.065) return;
        lastStep = now;
        brush(460, 130, 0.095, 0.24);
        brush(1200 + Math.random() * 800, 610, 0.1, 0.065, 0.023);
        break;
      case "bump":
        pop(220, 51, 0.17, 0.17);
        brush(980, 260, 0.13, 0.32);
        break;
      case "jump":
        brush(450, 3100, 0.22, 0.19, 0, 0.034);
        pop(160, 630, 0.16, 0.09);
        break;
      case "star":
        brush(2700, 6800, 0.22, 0.24, 0, 0.004, 8);
        brush(5900, 2400, 0.26, 0.15, 0.032, 0.021, 12);
        break;
      case "pickup":
        brush(2300, 830, 0.095, 0.14);
        pop(390, 1040, 0.115, 0.1, 0.012);
        break;
      case "gate":
        brush(1850, 610, 0.105, 0.22);
        brush(350, 120, 0.34, 0.49, 0.04, 0.048);
        pop(165, 48, 0.18, 0.15, 0.18);
        break;
      case "light":
        brush(320, 2100, 0.55, 0.43, 0, 0.066);
        brush(4600, 1200, 0.29, 0.085, 0.083);
        break;
      case "done":
        pop(265, 63, 0.22, 0.13);
        for (let i = 0; i < 6; i++)
          brush(900 + Math.random() * 3700, 570, 0.23, 0.11, i * 0.039, 0.012, 2);
        break;
      case "click":
        brush(1800, 530, 0.054, 0.15, 0, 0.002);
    }
  }

  return { unlock, mute, play };
}
