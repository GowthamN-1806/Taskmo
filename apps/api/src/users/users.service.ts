import { Injectable, NotFoundException } from '@nestjs/common';
import { UserSummary } from '@taskflow/shared';
import { PrismaService } from '../prisma/prisma.service';
import { UpdateProfileDto } from './dto/update-profile.dto';

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  private toUserSummary(user: {
    id: string;
    fullName: string;
    email: string;
    createdAt: Date;
  }): UserSummary {
    return {
      id: user.id,
      fullName: user.fullName,
      email: user.email,
      createdAt: user.createdAt.toISOString(),
    };
  }

  async getProfile(userId: string): Promise<UserSummary> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, fullName: true, email: true, createdAt: true },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    return this.toUserSummary(user);
  }

  async updateProfile(
    userId: string,
    dto: UpdateProfileDto,
  ): Promise<UserSummary> {
    const existing = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true },
    });
    if (!existing) {
      throw new NotFoundException('User not found');
    }

    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: { fullName: dto.fullName.trim() },
      select: { id: true, fullName: true, email: true, createdAt: true },
    });

    return this.toUserSummary(updated);
  }
}
