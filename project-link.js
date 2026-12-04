const limit = 100000;

export async function configurationURL(data) {
  const json = JSON.stringify({v:1,data});
  if (json.length > limit) throw new Error('Макет слишком большой для ссылки.');
  const stream = new Blob([json]).stream().pipeThrough(new CompressionStream('deflate'));
  const bytes = new Uint8Array(await new Response(stream).arrayBuffer());
  const encoded = btoa(String.fromCharCode(...bytes)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
  const url = new URL(location.pathname,location.origin);
  url.searchParams.set('cfg',encoded);
  return url.href;
}

export async function readConfiguration() {
  const encoded = new URL(location.href).searchParams.get('cfg');
  if (!encoded) return null;
  if (encoded.length > limit || !/^[\w-]+$/.test(encoded)) throw new Error('Некорректная ссылка на макет.');
  const bytes = Uint8Array.from(atob(encoded.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
  const reader = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate')).getReader();
  const decoder = new TextDecoder();
  let json = '';
  for (;;) {
    const {value,done} = await reader.read();
    if (done) break;
    json += decoder.decode(value,{stream:true});
    if (json.length > limit) {
      await reader.cancel();
      throw new Error('Макет слишком большой.');
    }
  }
  const payload = JSON.parse(json + decoder.decode());
  if (payload?.v !== 1 || typeof payload.data !== 'object' || !payload.data) throw new Error('Версия макета не поддерживается.');
  return payload.data;
}

export function linkButton(button, feedback, snapshot) {
  button.addEventListener('click',async () => {
    try {
      const url = await configurationURL(snapshot());
      try {
        await navigator.clipboard.writeText(url);
        feedback.textContent = 'Ссылка на макет скопирована.';
      } catch {
        const input = document.createElement('input');
        input.readOnly = true;
        input.value = url;
        input.setAttribute('aria-label','Ссылка на макет');
        feedback.replaceChildren(input);
        input.select();
      }
    } catch (error) {
      feedback.textContent = error.message;
    }
  });
}
