import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { Prisma, Transaction } from '../generated/prisma/client.js';
import { MonthlyStats } from './users.types.js';

type AccountWithTransactions = Prisma.AccountGetPayload<{
  include: {
    incoming: true;
    outgoing: true;
  };
}>;

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async getUserData(name: string) {
    const userData = await this.prisma.user.findFirst({
      where: { name },
      include: {
        accounts: {
          include: {
            outgoing: true,
            incoming: true,
          },
        },
      },
    });

    if (userData === null) {
      throw new Error('User was not found');
    }

    const accountToProvide = userData.accounts.map((account) => ({
      ...account,
      balance: this.calculateBalance(account),
      available: this.calculateAvailable(account),
      transactions: this.getAccountTransactions(account),
    }));

    const userDataToProvide = {
      ...userData,
      accounts: accountToProvide,
      monthlyStats: this.calculateMonthlyStats(userData.accounts),
    };

    return userDataToProvide;
  }

  calculateBalance(account: AccountWithTransactions) {
    let balance = 0;
    for (const transaction of account.incoming) {
      if (transaction.status === 'COMPLETED')
        balance += Math.round(transaction.amount * 100);
    }
    for (const transaction of account.outgoing) {
      if (transaction.status === 'COMPLETED')
        balance -= Math.round(transaction.amount * 100);
    }
    return balance / 100;
  }

  calculateAvailable(account: AccountWithTransactions) {
    let available = Math.round(this.calculateBalance(account) * 100);

    for (const transaction of account.outgoing) {
      if (transaction.status !== 'HELD') continue;

      const isReserveClosed = account.outgoing.some(
        (x) =>
          x.parentId === transaction.id &&
          (x.status === 'COMPLETED' || x.status === 'FAILED'),
      );

      if (!isReserveClosed) available -= Math.round(transaction.amount * 100);
    }
    return available / 100;
  }

  getAccountTransactions(account: AccountWithTransactions) {
    const outgoingTransactionsWithMinus = account.outgoing.map((x) => ({
      ...x,
      amount: -x.amount,
    }));
    const resultNotSorted = [
      ...account.incoming,
      ...outgoingTransactionsWithMinus,
    ];
    const result = resultNotSorted.sort(
      (a, b) => a.createdAt.getTime() - b.createdAt.getTime(),
    );
    return result;
  }

  calculateMonthlyStats(accounts: AccountWithTransactions[]) {
    const monthlyStats: Record<string, MonthlyStats> = {};

    const accountIds = accounts.map((account) => account.id);
    for (const account of accounts) {
      const accountTransactions = this.getAccountTransactions(account);
      const accountCompletedTransactions = accountTransactions.filter(
        (x) => x.status === 'COMPLETED',
      );

      const transactionsToInclude = accountCompletedTransactions.filter(
        (x) =>
          !(
            x.accountFromId !== null &&
            accountIds.includes(x.accountFromId) &&
            x.accountToId !== null &&
            accountIds.includes(x.accountToId)
          ),
      );

      for (const transaction of transactionsToInclude) {
        const month = transaction.createdAt.toISOString().slice(0, 7);
        const key = `${month}:${account.currency}`;
        if (!monthlyStats[key])
          monthlyStats[key] = {
            month,
            currency: account.currency,
            income: 0,
            expense: 0,
            count: 0,
          };
        monthlyStats[key].count += 1;

        const originalParentTransaction = this.getOriginalParentTransaction(
          transaction,
          accountTransactions,
        );
        if (originalParentTransaction.amount > 0)
          monthlyStats[key].income += Math.round(transaction.amount * 100);
        if (originalParentTransaction.amount < 0)
          monthlyStats[key].expense -= Math.round(transaction.amount * 100);
      }
    }

    for (const key in monthlyStats) {
      monthlyStats[key].income = monthlyStats[key].income / 100;
      monthlyStats[key].expense = monthlyStats[key].expense / 100;
    }
    return Object.values(monthlyStats);
  }

  getOriginalParentTransaction(
    transaction: Transaction,
    accountTransactions: Transaction[],
  ) {
    let currentTransaction = transaction;
    while (currentTransaction.parentId !== null) {
      const originalParentTransaction = accountTransactions.find(
        (x) => x.id === currentTransaction.parentId,
      );
      if (
        !originalParentTransaction ||
        originalParentTransaction.status !== 'COMPLETED'
      )
        break;
      currentTransaction = originalParentTransaction;
    }
    return currentTransaction;
  }
}
