import { useState, useCallback, useRef, useEffect } from 'react';

const decode = (base64: string): Uint8Array => {
  const binaryString = window.atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
};

const decodeAudioData = async (
  data: Uint8Array,
  ctx: AudioContext,
  sampleRate: number,
  numChannels: number
): Promise<AudioBuffer> => {
  const dataInt16 = new Int16Array(data.buffer);
  const frameCount = dataInt16.length / numChannels;
  const buffer = ctx.createBuffer(numChannels, frameCount, sampleRate);

  for (let channel = 0; channel < numChannels; channel++) {
    const channelData = buffer.getChannelData(channel);
    for (let i = 0; i < frameCount; i++) {
      channelData[i] = dataInt16[i * numChannels + channel] / 32768.0;
    }
  }
  return buffer;
};

export const useAudioPlayback = () => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [audioQueue, setAudioQueue] = useState<string[]>([]);
  const audioContextRef = useRef<AudioContext | null>(null);
  const currentSourceRef = useRef<AudioBufferSourceNode | null>(null);
  const bufferCacheRef = useRef<Map<string, AudioBuffer>>(new Map());

  useEffect(() => {
    const initAudioContext = () => {
      if (!audioContextRef.current) {
        audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
      }
    };

    // A user interaction is required to start the AudioContext.
    document.addEventListener('click', initAudioContext, { once: true });
    document.addEventListener('keydown', initAudioContext, { once: true });

    return () => {
      document.removeEventListener('click', initAudioContext);
      document.removeEventListener('keydown', initAudioContext);
      audioContextRef.current?.close();
    };
  }, []);

  // Effect for aggressive pre-caching. Triggers whenever the audio queue changes.
  useEffect(() => {
    const preCacheNextInQueue = () => {
      if (!audioContextRef.current) return;

      const PRE_CACHE_COUNT = 3;
      // We cache the items that are coming up, skipping the one currently playing or about to play (index 0).
      const itemsToPreCache = audioQueue.slice(1, 1 + PRE_CACHE_COUNT);

      itemsToPreCache.forEach(audioB64 => {
        if (audioB64 && !bufferCacheRef.current.has(audioB64)) {
          const localAudioContext = audioContextRef.current;
          // Fire-and-forget decoding.
          decodeAudioData(decode(audioB64), localAudioContext, 24000, 1)
            .then(buffer => {
              // Ensure the item is still in the queue before caching to avoid race conditions.
              if (audioQueue.includes(audioB64)) {
                bufferCacheRef.current.set(audioB64, buffer);
              }
            })
            .catch(err => console.error("Error pre-caching audio buffer:", err));
        }
      });
    };

    preCacheNextInQueue();
  }, [audioQueue]);

  // Effect for managing the playback state machine.
  useEffect(() => {
    const playNextInQueue = async () => {
      if (isPlaying || audioQueue.length === 0 || !audioContextRef.current) {
        return;
      }
      
      if (audioContextRef.current.state === 'suspended') {
        await audioContextRef.current.resume();
      }

      const audioB64 = audioQueue[0];
      setIsPlaying(true);

      try {
        let bufferToPlay: AudioBuffer;
        if (bufferCacheRef.current.has(audioB64)) {
          bufferToPlay = bufferCacheRef.current.get(audioB64)!;
          bufferCacheRef.current.delete(audioB64);
        } else {
          const audioBytes = decode(audioB64);
          bufferToPlay = await decodeAudioData(audioBytes, audioContextRef.current, 24000, 1);
        }
        
        const source = audioContextRef.current.createBufferSource();
        currentSourceRef.current = source;
        source.buffer = bufferToPlay;
        source.connect(audioContextRef.current.destination);
        
        source.onended = () => {
          currentSourceRef.current = null;
          setIsPlaying(false);
          setAudioQueue(prev => prev.slice(1));
        };
        
        source.start();
      } catch (error) {
        console.error("Error playing audio from queue:", error);
        setIsPlaying(false);
        setAudioQueue(prev => prev.slice(1)); // Skip problematic audio
      }
    };

    playNextInQueue();
  }, [audioQueue, isPlaying]);

  const queueAudio = useCallback((base64Audio: string) => {
    if (base64Audio) {
      setAudioQueue(prev => [...prev, base64Audio]);
    }
  }, []);

  return { queueAudio, isPlaying };
};