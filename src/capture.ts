import { Muxer, ArrayBufferTarget } from "webm-muxer";
export type Region = [number, number, number, number];
export async function capture(
  stream: MediaStream,
  region: Region,
  seconds: number,
  ended: () => void,
  failed: () => void,
) {
  let timer = 0,
    dead = false,
    videoEncoder: VideoEncoder | undefined,
    reader: ReadableStreamDefaultReader<any> | undefined,
    sound: any;
  const v = document.createElement("video");
  const dispose = () => {
    dead = true;
    clearInterval(timer);
    reader?.cancel().catch(() => {});
    stream.getTracks().forEach((t) => {
      t.onended = null;
      t.stop();
    });
    if (videoEncoder?.state === "configured") videoEncoder.close();
    if (sound?.state === "configured") sound.close();
    v.srcObject = null;
  };
  const error = () => {
    if (dead) return;
    dispose();
    failed();
  };
  try {
    v.muted = true;
    v.srcObject = stream;
    await v.play();
    const c = document.createElement("canvas"),
      [x, y, w, h] = region.map((n) => n / 100);
    const sw = w * v.videoWidth,
      sh = h * v.videoHeight,
      ratio = Math.min(1, 1280 / sw, 720 / sh);
    const width = (c.width = Math.max(2, 2 * Math.floor((sw * ratio) / 2))),
      height = (c.height = Math.max(2, 2 * Math.floor((sh * ratio) / 2)));
    const ctx = c.getContext("2d", { alpha: false })!;
    const draw = () =>
      ctx.drawImage(
        v,
        v.videoWidth * x,
        v.videoHeight * y,
        v.videoWidth * w,
        v.videoHeight * h,
        0,
        0,
        width,
        height,
      );
    const frames: EncodedVideoChunk[] = [],
      audio: { chunk: any; time: number }[] = [];
    let bytes = 0,
      last = -Infinity,
      meta: any,
      audioFormat: any,
      finishing = false;
    function end() {
      if (!dead && !finishing) {
        finishing = true;
        ended();
      }
    }
    function limit() {
      if (!seconds) {
        if (bytes > 256000000) end();
        return;
      }
      const now = Math.round(performance.now() * 1000),
        cut = now - seconds * 1e6;
      while (
        frames.length &&
        (bytes > 64000000 ||
          frames[0].timestamp < cut ||
          frames[0].type !== "key")
      )
        bytes -= frames.shift()!.byteLength;
      while (
        audio.length &&
        (audio[0].time < (frames[0]?.timestamp ?? cut) || bytes > 64000000)
      )
        bytes -= audio.shift()!.chunk.byteLength;
    }
    const track = stream.getAudioTracks()[0];
    if (track) {
      const Processor = (window as any).MediaStreamTrackProcessor,
        Encoder = (window as any).AudioEncoder;
      if (!Processor || !Encoder) throw Error("audio");
      reader = new Processor({ track }).readable.getReader();
      const first = await Promise.race([
        reader!.read(),
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(Error("audio")), 3000),
        ),
      ]);
      if (!first.value) throw Error("audio");
      const sample = first.value;
      audioFormat = {
        codec: "A_OPUS",
        sampleRate: sample.sampleRate,
        numberOfChannels: sample.numberOfChannels,
      };
      const offset = Math.round(performance.now() * 1000) - sample.timestamp;
      sound = new Encoder({
        output(chunk: any, m: any) {
          if (m?.decoderConfig) meta = m;
          audio.push({ chunk, time: chunk.timestamp + offset });
          bytes += chunk.byteLength;
          limit();
        },
        error,
      });
      try {
        sound.configure({ ...audioFormat, codec: "opus", bitrate: 128000 });
        sound.encode(sample);
      } finally {
        sample.close();
      }
      const pump = async () => {
        while (!dead && !finishing) {
          const { value, done } = await reader!.read();
          if (done) break;
          try {
            if (!dead && !finishing && sound.encodeQueueSize < 12)
              sound.encode(value);
          } finally {
            value.close();
          }
        }
      };
      pump().catch(error);
      track.onended = end;
    }
    videoEncoder = new VideoEncoder({
      output(chunk) {
        frames.push(chunk);
        bytes += chunk.byteLength;
        limit();
      },
      error,
    });
    videoEncoder.configure({
      codec: "vp8",
      width,
      height,
      bitrate: 2500000,
      framerate: 24,
      latencyMode: "realtime",
    });
    timer = window.setInterval(() => {
      if (
        !videoEncoder ||
        videoEncoder.state !== "configured" ||
        videoEncoder.encodeQueueSize > 3 ||
        v.readyState < 2 ||
        finishing
      )
        return;
      try {
        draw();
        const timestamp = Math.round(performance.now() * 1000),
          frame = new VideoFrame(c, { timestamp });
        try {
          const keyFrame = timestamp - last >= 1000000;
          videoEncoder.encode(frame, { keyFrame });
          if (keyFrame) last = timestamp;
        } finally {
          frame.close();
        }
      } catch {
        error();
      }
    }, 1000 / 24);
    stream.getVideoTracks()[0].onended = end;
    return {
      stop: dispose,
      async clip() {
        if (finishing || !seconds) {
          finishing = true;
          clearInterval(timer);
          stream.getTracks().forEach((t) => {
            t.onended = null;
            t.stop();
          });
          await videoEncoder?.flush();
          if (sound) await sound.flush();
        }
        if (!frames.length) throw Error("empty");
        const t0 = frames[0].timestamp,
          until = frames[frames.length - 1].timestamp + 42000;
        const selected = audio.filter((a) => a.time >= t0 && a.time < until);
        if (track && !selected.length) throw Error("audio");
        const mux = new Muxer({
          target: new ArrayBufferTarget(),
          video: { codec: "V_VP8", width, height, frameRate: 24 },
          audio: track ? audioFormat : undefined,
          firstTimestampBehavior: "permissive",
        });
        let i = 0;
        const add = () => {
          const a = selected[i];
          mux.addAudioChunk(a.chunk, i === 0 ? meta : undefined, a.time - t0);
          i++;
        };
        for (const f of frames) {
          while (i < selected.length && selected[i].time < f.timestamp) add();
          mux.addVideoChunk(f, undefined, f.timestamp - t0);
        }
        while (i < selected.length) add();
        mux.finalize();
        return new Blob([mux.target.buffer], { type: "video/webm" });
      },
      photo: () =>
        new Promise<Blob>((ok, fail) => {
          draw();
          c.toBlob((b) => (b ? ok(b) : fail()));
        }),
    };
  } catch (e) {
    dispose();
    throw e;
  }
}

export async function trimVideo(
  video: HTMLVideoElement,
  start: number,
  end: number,
  signal: AbortSignal,
) {
  if (
    !Number.isFinite(start) ||
    !Number.isFinite(end) ||
    start < 0 ||
    end <= start ||
    end > video.duration + 0.05
  )
    throw Error("range");
  video.pause();
  video.currentTime = start;
  if (video.seeking)
    await new Promise<void>((ok, fail) => {
      video.onseeked = () => ok();
      signal.addEventListener("abort", () => fail(), { once: true });
    });
  if (signal.aborted) throw Error();
  const stream: MediaStream = (video as any).captureStream();
  const parts: Blob[] = [];
  const recorder = new MediaRecorder(stream, { mimeType: "video/webm" });
  const done = new Promise<Blob>((ok, fail) => {
    recorder.ondataavailable = (e) => parts.push(e.data);
    recorder.onerror = () => fail();
    recorder.onstop = () =>
      signal.aborted || !parts.some((p) => p.size)
        ? fail()
        : ok(new Blob(parts, { type: "video/webm" }));
  });
  const stop = () => {
    if (recorder.state !== "inactive") recorder.stop();
  };
  signal.addEventListener("abort", stop, { once: true });
  const id = setInterval(() => {
    if (video.currentTime >= end || video.ended || video.error || video.paused)
      stop();
  }, 30);
  try {
    video.playbackRate = 1;
    recorder.start(1000);
    await video.play();
    return await done;
  } finally {
    clearInterval(id);
    video.pause();
    stream.getTracks().forEach((t) => t.stop());
    stop();
  }
}
