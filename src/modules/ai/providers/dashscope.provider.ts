import { Injectable } from '@nestjs/common';
import OpenAI from 'openai';
import { AiCallParams, AiCallResult } from '../ai.service';

/**
 * 通义千问（DashScope）Provider
 * DashScope 兼容 OpenAI API 格式，直接复用 OpenAI SDK，切换 baseURL 即可
 * 文档：https://help.aliyun.com/zh/model-studio/developer-reference/compatibility-of-openai-with-dashscope
 */
@Injectable()
export class DashscopeProvider {
  private client: OpenAI | null = null;

  private getClient(): OpenAI {
    if (!process.env.DASHSCOPE_API_KEY) {
      throw new Error('DASHSCOPE_API_KEY 未配置');
    }
    if (!this.client) {
      this.client = new OpenAI({
        apiKey: process.env.DASHSCOPE_API_KEY,
        baseURL: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
      });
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
