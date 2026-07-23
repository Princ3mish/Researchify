import { tavily } from '@tavily/core';
import { env } from '../config/env';

export const tavilyClient = tavily({ apiKey: env.TAVILY_API_KEY as string });
