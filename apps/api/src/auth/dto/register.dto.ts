import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ClientType } from '@taskflow/shared';
import { Transform } from 'class-transformer';
import { IsEmail, IsEnum, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class RegisterDto {
  @ApiProperty({ example: 'Alex Rivera', maxLength: 120 })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  fullName: string;

  @ApiProperty({ example: 'alex@example.com' })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsEmail()
  @MaxLength(255)
  email: string;

  @ApiProperty({ example: 'StrongPass123!', minLength: 8, maxLength: 72 })
  @IsString()
  @MinLength(8)
  @MaxLength(72)
  password: string;

  @ApiPropertyOptional({
    enum: ClientType,
    default: ClientType.WEB,
    description:
      'Use "web" to receive the refresh token in a Secure HttpOnly cookie, or "mobile" to receive it in the response body for Expo SecureStore.',
  })
  @IsOptional()
  @IsEnum(ClientType)
  clientType?: ClientType = ClientType.WEB;
}
