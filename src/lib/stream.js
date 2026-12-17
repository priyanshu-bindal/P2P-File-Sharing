export async function checksum(buffer) {
  const hash = await crypto.subtle.digest('SHA-256', buffer);
  return Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, '0')).join('');
}

// One outstanding checkpoint per recipient. A repeated header asks for
// the last verified byte offset, including when the final ACK was lost.
export async function streamFile(item, link, read, send, progress) {
  const { id: fileId, name, size, mimeType, _file } = item;
  let retries = 0;
  let offset = 0;
  while (!link.cancelled) {
    const conn = link.current();
    if (!conn) throw Error('Connection lost');
    if (!conn.open || conn.paused) {
      await link.wait();
      continue;
    }
    const request = async packet => {
      const response = link.wait(30000);
      if (!send(conn, { ...packet, fileId })) link.wake();
      const ack = await response;
      if (ack?.type === 'file-receive-failed') throw Error('File verification failed');
      return ack;
    };
    const header = await request({ type: 'file-meta', name, size, mimeType, version: 2 });
    if (header?.type === 'file-received-ack') return;
    if (header?.type === 'checkpoint' && Number.isSafeInteger(header.offset) &&
        header.offset >= 0 && header.offset <= size) {
      offset = header.offset;
      while (offset < size && !link.cancelled && link.current() === conn && !conn.paused) {
        const length = conn.slow ? 65536 : 524288;
        const chunk = conn.slow ? 4096 : 12288;
        const block = await read(_file.slice(offset, offset + length));
        if (!block.byteLength) throw Error('File read failed');
        const digest = await checksum(block);
        let pos = 0;
        const dc = conn.dataChannel;
        while (pos < block.byteLength && link.current() === conn && !conn.paused && !link.cancelled) {
          if (dc.bufferedAmount > (conn.slow ? 65536 : 262144)) {
            dc.bufferedAmountLowThreshold = 32768;
            const drain = () => link.wake('drained');
            dc.addEventListener('bufferedamountlow', drain);
            const result = await link.wait(15000);
            dc.removeEventListener('bufferedamountlow', drain);
            if (result !== 'drained') break;
            continue;
          }
          const data = block.slice(pos, pos + chunk);
          if (!send(conn, { type: 'file-chunk', fileId, offset: offset + pos, data })) break;
          pos += data.byteLength;
        }
        if (pos !== block.byteLength || link.cancelled) break;
        const ack = await request({ type: 'verify', offset, digest });
        if (ack?.type !== 'checkpoint' || ack.offset !== offset + pos) break;
        offset += pos;
        retries = 0;
        progress(offset);
      }
      if (offset === size && !link.cancelled && link.current() === conn && !conn.paused) {
        if ((await request({ type: 'file-complete' }))?.type === 'file-received-ack') return;
      }
    }
    if (link.current() === conn && !conn.paused && ++retries > 2) throw Error('Delivery timed out');
  }
}

export function recipient(current) {
  return {
    current,
    wake() {},
    wait(timeout) {
      return new Promise(resolve => {
        const timer = timeout && setTimeout(() => this.wake(), timeout);
        this.wake = value => {
          clearTimeout(timer);
          this.wake = () => {};
          resolve(value);
        };
      });
    },
    cancel() {
      this.cancelled = true;
      this.wake();
    },
  };
}
