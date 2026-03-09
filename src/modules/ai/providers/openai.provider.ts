import { Injectable } from '@nestjs/common';
import OpenAI from 'openai';
import { AiCallParams, AiCallResult } from '../ai.service';

@Injectable()
export class OpenAiProvider {
  private client: OpenAI | null = null;

  private getClient(): OpenAI {
    if (!process.env.OPENAI_API_KEY) {
      throw new Error('OPENAI_API_KEY 未配置');
    }
    if (!this.client) {
      this.client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
    }
    return this.client;
  }

  async call(params: AiCallParams): Promise<AiCallResult> {
    const response = await this.getClient().chat.completions.create({
      model: params.model,
      messages: [{ role: 'user', content: params.prompt }],
      temperature: params.temperature,
      max_tokens: params.maxTokens,
    });

    const choice = response.choices[0];
    return {
      text: choice?.message?.content ?? '',
      model: response.model,
      usage: {
        promptTokens: response.usage?.prompt_tokens ?? 0,
        completionTokens: response.usage?.completion_tokens ?? 0,
        totalTokens: response.usage?.total_tokens ?? 0,
      },
    };
  }
}
