import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { ConfigModule } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ScheduleModule } from '@nestjs/schedule';
import { AuthService } from './auth.service';
import { SessionsService } from './sessions.service';
import { SessionCleanupTask } from './tasks/session-cleanup.task';
import { AuthController } from './auth.controller';
import { JwtStrategy } from './strategies/jwt.strategy';
import { LocalStrategy } from './strategies/local.strategy';
import { Session } from './entities/session.entity';
import { UsersModule } from '../users/users.module';

@Module({
  imports: [
    ConfigModule,
    PassportModule.register({ defaultStrategy: 'jwt' }),
    JwtModule.register({}),
    TypeOrmModule.forFeature([Session]),
    ScheduleModule.forRoot(),
    UsersModule,
  ],
  controllers: [AuthController],
  providers: [AuthService, SessionsService, SessionCleanupTask, JwtStrategy, LocalStrategy],
  exports: [AuthService, SessionsService],
})
export class AuthModule {}
