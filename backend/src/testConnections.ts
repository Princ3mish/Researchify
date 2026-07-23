import { getNvidiaClient } from './services/nvidiaClient';
import { tavilyClient } from './services/tavilyClient';

async function main() {
  // --- NVIDIA NIM Test ---
  try {
    const client = getNvidiaClient();
    const completion = await client.chat.completions.create({
      model: 'google/gemma-4-31b-it',
      messages: [{ role: 'user', content: 'Say hello in exactly 5 words.' }],
      temperature: 0.5,
      max_tokens: 50,
      stream: false,
    });
    const text = completion.choices[0].message.content;
    console.log('NVIDIA NIM TEST RESULT:', text);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    console.error('NVIDIA NIM ERROR:', message);
  }

  // --- Tavily Test ---
  try {
    const response = await tavilyClient.search('latest AI agent frameworks 2026');
    const first = response.results[0];
    console.log('TAVILY TEST RESULT:', first.title, '|', first.url);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    console.error('TAVILY TEST ERROR:', message);
  }
}

main();
