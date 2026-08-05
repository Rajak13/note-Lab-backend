import { Router, Request, Response } from 'express';

const router = Router();

router.post('/speak', async (req: Request, res: Response) => {
  try {
    const { text, voiceId, service } = req.body;
    const providedKey = (req.headers['x-api-key'] as string) || req.body.apiKey;

    const elevenLabsKey =
      (service === 'elevenlabs' ? providedKey : null) ||
      process.env.ELEVENLABS_API_KEY ||
      (providedKey && !providedKey.startsWith('sk-') ? providedKey : null);

    const openAIKey =
      (service === 'openai' ? providedKey : null) ||
      process.env.OPENAI_API_KEY ||
      (providedKey && providedKey.startsWith('sk-') ? providedKey : null);

    if (!text || typeof text !== 'string') {
      res.status(400).json({ error: 'Text string is required for audio synthesis' });
      return;
    }

    // ── 1. ElevenLabs TTS Route ──
    if (elevenLabsKey && elevenLabsKey.trim().length > 0) {
      // Use free-tier compatible premade voice ID (Jessica: cgSgspJ2msm6clMCkdW9 or George: JBFqnCBsd6RMkjVDRZzb)
      const targetVoice = (voiceId && voiceId !== '21m00Tcm4TlvDq8ikWAM' && voiceId.length > 5) ? voiceId : 'cgSgspJ2msm6clMCkdW9';
      console.log(`🎙️ Synthesizing hyper-realistic neural voice via ElevenLabs (VoiceId: ${targetVoice})...`);
      const response = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${targetVoice}`, {
        method: 'POST',
        headers: {
          'Accept': 'audio/mpeg',
          'Content-Type': 'application/json',
          'xi-api-key': elevenLabsKey.trim(),
        },
        body: JSON.stringify({
          text,
          model_id: 'eleven_multilingual_v2',
          voice_settings: { stability: 0.5, similarity_boost: 0.75 },
        }),
      });

      if (response.ok) {
        const audioBuffer = await response.arrayBuffer();
        res.set('Content-Type', 'audio/mpeg');
        res.send(Buffer.from(audioBuffer));
        return;
      } else {
        const errBody = await response.text();
        console.error('ElevenLabs TTS Error:', response.status, errBody);
      }
    }

    // ── 2. OpenAI Speech Route ──
    if (openAIKey && openAIKey.trim().length > 0) {
      const validOpenAIVoices = ['nova', 'alloy', 'shimmer', 'echo', 'fable', 'onyx'];
      const targetVoice = validOpenAIVoices.includes(voiceId) ? voiceId : 'nova';
      console.log(`🎙️ Synthesizing studio neural voice via OpenAI (Voice: ${targetVoice})...`);
      const response = await fetch('https://api.openai.com/v1/audio/speech', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${openAIKey.trim()}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: 'tts-1',
          input: text,
          voice: targetVoice,
        }),
      });

      if (response.ok) {
        const audioBuffer = await response.arrayBuffer();
        res.set('Content-Type', 'audio/mpeg');
        res.send(Buffer.from(audioBuffer));
        return;
      } else {
        const errBody = await response.text();
        console.error('OpenAI TTS Error:', response.status, errBody);
      }
    }

    // ── 3. Clean Fallback Notice ──
    res.status(200).json({
      fallback: true,
      message: 'No valid TTS API key provided. Client will use enhanced browser human voice.',
    });
  } catch (error) {
    console.error('TTS endpoint exception:', error);
    res.status(200).json({ fallback: true, error: 'Audio synthesis fallback active' });
  }
});

export default router;
