import {
  ArrayMaxSize,
  IsArray,
  IsEnum,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { BoardCategory } from '../../../../../generated/prisma/client';
import { ApiPropertyOptional } from '@nestjs/swagger';

export const POST_CONTENT_FORMATS = ['PLAIN', 'HTML'] as const;
export type PostContentFormat = (typeof POST_CONTENT_FORMATS)[number];

export const ARCHIVE_LINK_ITEM_TYPES = ['ALGORITHM', 'PERSONAL'] as const;
export type ArchiveLinkItemType = (typeof ARCHIVE_LINK_ITEM_TYPES)[number];

export class ArchiveLinkInputDto {
  @IsIn(ARCHIVE_LINK_ITEM_TYPES)
  itemType: ArchiveLinkItemType;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  itemId: number;
}

export class PostAttachmentDto {
  @IsString()
  @IsNotEmpty()
  imageUrl: string;

  @IsString()
  @IsOptional()
  originalFileName?: string;
}

export class CreatePostDto {
  @IsEnum(BoardCategory)
  @IsNotEmpty()
  category: BoardCategory;

  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  title: string;

  @IsString()
  @IsNotEmpty()
  content: string;

  @ApiPropertyOptional({ enum: POST_CONTENT_FORMATS, default: 'PLAIN' })
  @IsOptional()
  @IsIn(POST_CONTENT_FORMATS)
  contentFormat?: PostContentFormat;

  @IsString()
  @IsOptional()
  imageUrl?: string;

  @IsString()
  @IsOptional()
  originalFileName?: string;

  @IsArray()
  @IsOptional()
  @ValidateNested({ each: true })
  @Type(() => PostAttachmentDto)
  attachments?: PostAttachmentDto[];

  @ApiPropertyOptional({
    description: 'Archive items to embed in post (max 5)',
    type: [ArchiveLinkInputDto],
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(5)
  @ValidateNested({ each: true })
  @Type(() => ArchiveLinkInputDto)
  archiveLinks?: ArchiveLinkInputDto[];

  @ApiPropertyOptional({ description: 'Lotto rank (only for WINNING)' })
  @IsOptional()
  @IsNumber()
  lottoRank?: number;

  @ApiPropertyOptional({ description: 'Lotto round (only for WINNING)' })
  @IsOptional()
  @IsNumber()
  lottoRound?: number;

  @ApiPropertyOptional({
    description:
      'Lotto identifier from QR code or online OCR hash (only for WINNING)',
  })
  @IsOptional()
  @IsString()
  lottoIdentifier?: string;

  @ApiPropertyOptional({
    enum: ['QR', 'ONLINE_OCR'],
    description: 'Verification method for WINNING post (QR or ONLINE_OCR)',
  })
  @IsOptional()
  @IsIn(['QR', 'ONLINE_OCR'])
  verificationType?: 'QR' | 'ONLINE_OCR';
}

export class UpdatePostDto {
  @IsOptional()
  @IsString()
  @MaxLength(100)
  title?: string;

  @IsOptional()
  @IsString()
  content?: string;

  @ApiPropertyOptional({ enum: POST_CONTENT_FORMATS })
  @IsOptional()
  @IsIn(POST_CONTENT_FORMATS)
  contentFormat?: PostContentFormat;

  @IsOptional()
  @IsString()
  imageUrl?: string | null;

  @IsOptional()
  @IsString()
  originalFileName?: string | null;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => PostAttachmentDto)
  attachments?: PostAttachmentDto[];

  @ApiPropertyOptional({
    description: 'Existing PostArchiveLink IDs to keep',
    type: [Number],
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(5)
  @Type(() => Number)
  @IsInt({ each: true })
  keepArchiveLinkIds?: number[];

  @ApiPropertyOptional({
    description: 'New archive items to add (total kept + added <= 5)',
    type: [ArchiveLinkInputDto],
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(5)
  @ValidateNested({ each: true })
  @Type(() => ArchiveLinkInputDto)
  addArchiveLinks?: ArchiveLinkInputDto[];
}

export class ReportPostDto {
  @IsString()
  @IsNotEmpty()
  reason: string;
}
