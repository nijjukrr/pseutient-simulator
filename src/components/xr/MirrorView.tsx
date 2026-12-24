import { useEffect, useRef } from 'react';

export function MirrorView() {
  const viewer = useRef<HTMLIFrameElement>(null);
  const url = import.meta.env.BASE_URL + 'xray-mirror/index.html';
  useEffect(() => {
    const frame = viewer.current;
    return () => {
      frame?.contentWindow?.postMessage('pseutient:stop', window.location.origin);
    };
  }, []);
  return (
    <section aria-label="X-Ray Mirror">
      <iframe
        ref={viewer}
        title="X-Ray Mirror"
        src={url}
        allow="camera 'self'; microphone 'none'; fullscreen 'self'"
        className="block w-full rounded-2xl border-0 bg-slate-950"
        style={{ height: 'max(590px, calc(100dvh - 9rem))' }}
      />
    </section>
  );
}
