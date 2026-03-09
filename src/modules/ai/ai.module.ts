import { Module } from '@nestjs/common';
import { AiService } from './ai.service';
import { AnthropicProvider } from './providers/anthropic.provider';
import { OpenAiProvider } from './providers/openai.provider';
import { DashscopeProvider } from './providers/dashscope.provider';

@Module({
  providers: [AiService, OpenAiProvider, AnthropicProvider, DashscopeProvider],
  exports: [AiService],
})
export class AiModule {}
