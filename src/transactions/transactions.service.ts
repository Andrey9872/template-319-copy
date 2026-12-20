import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { UsersService } from '../users/users.service.js';

@Injectable()
export class TransactionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly userService: UsersService,
  ) {}

  async deposit(accountId: number, amount: number) {
    const account = await this.prisma.account.findUnique({
      where: { id: accountId },
    });

    if (account === null) {
      throw new Error('Account was not found');
    }

    if (
      !Number.isFinite(amount) ||
      amount < 0.01 ||
      Math.round(amount * 100) / 100 !== amount ||
      !Number.isSafeInteger(Math.round(amount * 100))
    ) {
      throw new Error('Invalid amount');
    }

    return await this.prisma.transaction.create({
      data: {
        accountFromId: null,
        accountToId: accountId,
        amount,
        parentId: null,
        createdAt: new Date(),
        status: 'COMPLETED',
      },
    });
  }

  async withdrawal(accountId: number, amount: number) {
    // Check amount
    if (
      !Number.isFinite(amount) ||
      amount < 0.01 ||
      Math.round(amount * 100) / 100 !== amount ||
      !Number.isSafeInteger(Math.round(amount * 100))
    ) {
      throw new Error('Invalid amount');
    }

    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`
        SELECT id FROM accounts
        WHERE id = ${accountId}
        FOR UPDATE
      `;

      // Get account
      const account = await tx.account.findUnique({
        where: { id: accountId },
        include: {
          incoming: true,
          outgoing: true,
        },
      });

      if (account === null) {
        throw new Error('Account was not found');
      }

      // Check available amount
      const available = this.userService.calculateAvailable(account);
      if (amount > available) {
        throw new Error('Amount is not available');
      }

      // Withdrawal
      return tx.transaction.create({
        data: {
          accountFromId: accountId,
          accountToId: null,
          amount,
          parentId: null,
          createdAt: new Date(),
          status: 'COMPLETED',
        },
      });
    });
  }

  async transfer(accountFromId: number, accountToId: number, amount: number) {
    // Check accounts
    if (accountFromId === accountToId) {
      throw new Error('Accounts must be different');
    }

    // Check amount
    if (
      !Number.isFinite(amount) ||
      amount < 0.01 ||
      Math.round(amount * 100) / 100 !== amount ||
      !Number.isSafeInteger(Math.round(amount * 100))
    ) {
      throw new Error('Invalid amount');
    }

    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`
        SELECT id FROM accounts
        WHERE id = ${accountFromId} OR id = ${accountToId}
        ORDER BY id
        FOR UPDATE
      `;

      // Get accountFrom
      const accountFrom = await tx.account.findUnique({
        where: { id: accountFromId },
        include: {
          incoming: true,
          outgoing: true,
        },
      });

      if (accountFrom === null) {
        throw new Error('Account for withdrawal was not found');
      }

      // Get accountTo
      const accountTo = await tx.account.findUnique({
        where: { id: accountToId },
      });

      if (accountTo === null) {
        throw new Error('Account for deposit was not found');
      }

      // Check currency
      if (accountFrom.currency !== accountTo.currency) {
        throw new Error('Currencies must match');
      }

      // Check available amount
      const available = this.userService.calculateAvailable(accountFrom);
      if (amount > available) {
        throw new Error('Amount is not available');
      }

      // Withdrawal
      return tx.transaction.create({
        data: {
          accountFromId: accountFromId,
          accountToId: accountToId,
          amount,
          parentId: null,
          createdAt: new Date(),
          status: 'COMPLETED',
        },
      });
    });
  }
}
