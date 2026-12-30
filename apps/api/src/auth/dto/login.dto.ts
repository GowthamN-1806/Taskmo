import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ClientType } from '@taskflow/shared';
import { Transform } from 'class-transformer';
import { IsEmail, IsEnum, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class LoginDto {
  @ApiProperty({ example: 'demo@taskflow.test' })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsEmail()
  @MaxLength(255)
  email: string;

  @ApiProperty({ example: 'DemoPass123!' })
  @IsString()
  @MinLength(1)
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
