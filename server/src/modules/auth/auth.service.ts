import bcrypt from 'bcryptjs';
import jwt, { SignOptions } from 'jsonwebtoken';
import { env } from '../../config/env';
import { UserRole } from '../../constants/enums';
import { IUser, UserModel } from '../../models/User';
import { VenuePartnerModel } from '../../models/VenuePartner';
import { AppError } from '../../utils/errors';

interface TokenPair {
  accessToken: string;
  refreshToken: string;
}

function issueTokens(user: IUser): TokenPair {
  const payload = {
    sub: user._id.toString(),
    role: user.role,
    email: user.email,
    name: user.name
  };

  const accessToken = jwt.sign(payload, env.JWT_ACCESS_SECRET, {
    expiresIn: env.JWT_ACCESS_EXPIRES_IN as SignOptions['expiresIn']
  });

  const refreshToken = jwt.sign({ sub: user._id.toString(), type: 'refresh' }, env.JWT_REFRESH_SECRET, {
    expiresIn: env.JWT_REFRESH_EXPIRES_IN as SignOptions['expiresIn']
  });

  return { accessToken, refreshToken };
}

export async function registerUser(input: {
  name: string;
  email: string;
  phone?: string;
  password: string;
  role: 'customer' | 'partner';
}) {
  const existing = await UserModel.findOne({ email: input.email }).lean();
  if (existing) {
    throw new AppError(409, 'EMAIL_EXISTS', 'An account with this email address already exists.');
  }

  const passwordHash = await bcrypt.hash(input.password, 12);
  const user = await UserModel.create({
    name: input.name,
    email: input.email,
    phone: input.phone,
    passwordHash,
    role: input.role,
    status: 'Active'
  });

  const { accessToken, refreshToken } = issueTokens(user);
  user.refreshTokenHash = await bcrypt.hash(refreshToken, 10);
  user.lastLoginAt = new Date();
  await user.save();

  return {
    user: {
      id: user._id.toString(),
      name: user.name,
      email: user.email,
      phone: user.phone,
      role: user.role
    },
    accessToken,
    refreshToken
  };
}

export async function loginUser(input: { email: string; password: string }) {
  const user = await UserModel.findOne({ email: input.email }).select('+passwordHash');
  if (!user) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
  }

  if (user.status !== 'Active') {
    throw new AppError(403, 'ACCOUNT_SUSPENDED', 'Your account has been suspended.');
  }

  const valid = await bcrypt.compare(input.password, user.passwordHash);
  if (!valid) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
  }

  const { accessToken, refreshToken } = issueTokens(user);
  user.refreshTokenHash = await bcrypt.hash(refreshToken, 10);
  user.lastLoginAt = new Date();
  await user.save();

  const partnerProfile =
    user.role === 'partner'
      ? await VenuePartnerModel.findOne({ userId: user._id }).lean()
      : null;

  return {
    user: {
      id: user._id.toString(),
      name: user.name,
      email: user.email,
      phone: user.phone,
      role: user.role
    },
    partnerProfile,
    accessToken,
    refreshToken
  };
}

export async function refreshUserSession(refreshToken: string) {
  let decoded: { sub?: string; type?: string };
  try {
    decoded = jwt.verify(refreshToken, env.JWT_REFRESH_SECRET) as { sub?: string; type?: string };
  } catch {
    throw new AppError(401, 'INVALID_REFRESH_TOKEN', 'Refresh token is invalid or expired.');
  }

  if (!decoded.sub || decoded.type !== 'refresh') {
    throw new AppError(401, 'INVALID_REFRESH_TOKEN', 'Invalid refresh token.');
  }

  const user = await UserModel.findById(decoded.sub).select('+refreshTokenHash');
  if (!user || !user.refreshTokenHash) {
    throw new AppError(401, 'INVALID_REFRESH_TOKEN', 'Session is no longer active.');
  }
  if (user.status !== 'Active') {
    throw new AppError(403, 'ACCOUNT_SUSPENDED', 'Your account has been suspended.');
  }

  const matches = await bcrypt.compare(refreshToken, user.refreshTokenHash);
  if (!matches) {
    throw new AppError(401, 'INVALID_REFRESH_TOKEN', 'Refresh token mismatch.');
  }

  const tokens = issueTokens(user);
  user.refreshTokenHash = await bcrypt.hash(tokens.refreshToken, 10);
  await user.save();

  return {
    user: {
      id: user._id.toString(),
      name: user.name,
      email: user.email,
      phone: user.phone,
      role: user.role
    },
    ...tokens
  };
}

export async function logoutUser(userId: string): Promise<void> {
  await UserModel.findByIdAndUpdate(userId, { $set: { refreshTokenHash: null } });
}

export async function getCurrentUserProfile(userId: string, role: UserRole) {
  const user = await UserModel.findById(userId).select('name email phone role status createdAt').lean();
  if (!user) {
    throw new AppError(404, 'USER_NOT_FOUND', 'User not found.');
  }

  const partnerProfile =
    role === 'partner' ? await VenuePartnerModel.findOne({ userId }).lean() : null;

  return {
    user: {
      id: user._id.toString(),
      name: user.name,
      email: user.email,
      phone: user.phone,
      role: user.role,
      status: user.status
    },
    partnerProfile
  };
}
