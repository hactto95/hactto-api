import {
  ArrayMaxSize,
  IsArray,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

export const ARCHIVE_FOLDER_COLORS = [
  'cyan',
  'purple',
  'emerald',
  'amber',
  'rose',
  'slate',
] as const;

export type ArchiveFolderColor = (typeof ARCHIVE_FOLDER_COLORS)[number];
export type ArchiveItemType = 'ALGORITHM' | 'PERSONAL';

export class CreateArchiveFolderDto {
  @IsString()
  @MinLength(1)
  @MaxLength(30)
  name: string;

  @IsOptional()
  @IsString()
  @IsIn(ARCHIVE_FOLDER_COLORS)
  color?: ArchiveFolderColor;

  @IsOptional()
  @IsInt()
  @Min(1)
  parentId?: number | null;
}

export class UpdateArchiveFolderDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(30)
  name?: string;

  @IsOptional()
  @IsString()
  @IsIn(ARCHIVE_FOLDER_COLORS)
  color?: ArchiveFolderColor;

  @IsOptional()
  @IsInt()
  @Min(0)
  sortOrder?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  parentId?: number | null;
}

export class SyncItemFoldersDto {
  @IsIn(['ALGORITHM', 'PERSONAL'])
  itemType: ArchiveItemType;

  @IsInt()
  @Min(1)
  itemId: number;

  @IsArray()
  @IsInt({ each: true })
  folderIds: number[];
}

export class ArchiveItemRefDto {
  @IsIn(['ALGORITHM', 'PERSONAL'])
  itemType: ArchiveItemType;

  @IsInt()
  @Min(1)
  itemId: number;
}

export class AddItemsToFolderDto {
  @IsArray()
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => ArchiveItemRefDto)
  items: ArchiveItemRefDto[];
}

export class UpdateItemAliasDto {
  @IsIn(['ALGORITHM', 'PERSONAL'])
  itemType: ArchiveItemType;

  @IsInt()
  @Min(1)
  itemId: number;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  alias?: string | null;
}
