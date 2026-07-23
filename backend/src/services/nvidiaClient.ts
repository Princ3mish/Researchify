import OpenAI from 'openai';
import { env } from '../config/env';

export function getNvidiaClient(): OpenAI {
  return new OpenAI({
    apiKey: env.NVIDIA_API_KEY as string,
    baseURL: 'https://integrate.api.nvidia.com/v1',
  });
}
