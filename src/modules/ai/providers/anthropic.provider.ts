import { Injectable } from '@nestjs/common';
import Anthropic from '@anthropic-ai/sdk';
import { AiCallParams, AiCallResult } from '../ai.service';

@Injectable()
export class AnthropicProvider {
  private client: Anthropic | null = null;

  private getClient(): Anthropic {
    if (!process.env.ANTHROPIC_API_KEY) {
      throw new Error('ANTHROPIC_API_KEY 未配置');
    }
    if (!this.client) {
      this.client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
    }
    return this.client;
  }

  async call(params: AiCallParams): Promise<AiCallResult> {
    const response = await this.getClient().messages.create({
      model: params.model,
      max_tokens: params.maxTokens,
      temperature: params.temperature,
      messages: [{ role: 'user', content: params.prompt }],
    });

    const content = response.content[0];
    const text = content?.type === 'text' ? content.text : '';

    return {
      text,
      model: response.model,
      usage: {
        promptTokens: response.usage.input_tokens,
        completionTokens: response.usage.output_tokens,
        totalTokens: response.usage.input_tokens + response.usage.output_tokens,
      },
    };
  }
}
