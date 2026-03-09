import { Injectable } from '@nestjs/common';
import { AnthropicProvider } from './providers/anthropic.provider';
import { OpenAiProvider } from './providers/openai.provider';
import { DashscopeProvider } from './providers/dashscope.provider';

export interface AiCallParams {
  model: string;
  prompt: string;
  temperature: number;
  maxTokens: number;
}

export interface AiCallResult {
  text: string;
  model: string;
  usage: {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
  };
}

@Injectable()
export class AiService {
  constructor(
    private readonly openaiProvider: OpenAiProvider,
    private readonly anthropicProvider: AnthropicProvider,
    private readonly dashscopeProvider: DashscopeProvider,
  ) {}

  async call(params: AiCallParams): Promise<AiCallResult> {
    if (params.model.startsWith('gpt') || params.model.startsWith('o1') || params.model.startsWith('o3')) {
      return this.openaiProvider.call(params);
    }
    if (params.model.startsWith('claude')) {
      return this.anthropicProvider.call(params);
    }
    // 通义千问系列：qwen-turbo、qwen-plus、qwen-max 等
    if (params.model.startsWith('qwen')) {
      return this.dashscopeProvider.call(params);
    }
    throw new Error(`不支持的模型: ${params.model}`);
  }
}
