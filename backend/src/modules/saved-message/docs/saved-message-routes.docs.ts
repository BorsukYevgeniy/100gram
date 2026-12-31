import { applyDecorators } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
} from '@nestjs/swagger';
import { ApiPaginationDocs } from '../../../common/decorators/docs/pagination/api-pagination-docs.decorator';
import { ApiMessageIdDocs } from '../../message/docs/shared';

const savedMessageSchema = {
  type: 'object' as const,
  properties: {
    userId: { type: 'integer', example: 42 },
    messageId: { type: 'integer', example: 101 },
    savedAt: {
      type: 'string',
      format: 'date-time',
      example: '2025-01-15T10:30:00.000Z',
    },
  },
};

export class SavedMessageRoutesDocs {
  static GetAll() {
    return applyDecorators(
      ApiOperation({
        summary: 'Get saved messages',
        description:
          'Returns the authenticated user saved messages using cursor pagination',
      }),
      ApiOkResponse({
        description: 'Saved messages fetched successfully',
        schema: {
          type: 'object',
          properties: {
            savedMessages: {
              type: 'array',
              items: savedMessageSchema,
            },
            nextCursor: {
              type: 'integer',
              nullable: true,
              example: 101,
            },
            hasMore: { type: 'boolean', example: false },
            limit: { type: 'integer', example: 10 },
          },
        },
      }),
      ApiPaginationDocs(),
    );
  }

  static Add() {
    return applyDecorators(
      ApiOperation({
        summary: 'Save a message',
        description: 'Adds a message from one of the user chats to saved',
      }),
      ApiCreatedResponse({
        description: 'Message added to saved messages',
        schema: savedMessageSchema,
      }),
      ApiBadRequestResponse({ description: 'Message ID is invalid' }),
      ApiNotFoundResponse({ description: 'Message not found' }),
      ApiForbiddenResponse({
        description: 'You are not a participant of the message chat',
      }),
      ApiConflictResponse({ description: 'Message is already saved' }),
      ApiMessageIdDocs(),
    );
  }

  static Remove() {
    return applyDecorators(
      ApiOperation({
        summary: 'Remove a saved message',
        description: 'Removes a message from the authenticated user saved list',
      }),
      ApiOkResponse({
        description: 'Saved message removed successfully',
        schema: savedMessageSchema,
      }),
      ApiBadRequestResponse({ description: 'Message ID is invalid' }),
      ApiNotFoundResponse({ description: 'Saved message not found' }),
      ApiMessageIdDocs(),
    );
  }
}
