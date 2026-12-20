import { Resolver, Mutation, Args, Int, Float } from '@nestjs/graphql';
import { TransactionsService } from './transactions.service.js';
import { Transaction } from '../users/users.types.js';

@Resolver()
export class TransactionsResolver {
  constructor(private readonly transactionsService: TransactionsService) {}

  @Mutation(() => Transaction)
  deposit(
    @Args('accountId', { type: () => Int }) accountId: number,
    @Args('amount', { type: () => Float }) amount: number,
  ) {
    return this.transactionsService.deposit(accountId, amount);
  }

  @Mutation(() => Transaction)
  withdrawal(
    @Args('accountId', { type: () => Int }) accountId: number,
    @Args('amount', { type: () => Float }) amount: number,
  ) {
    return this.transactionsService.withdrawal(accountId, amount);
  }

  @Mutation(() => Transaction)
  transfer(
    @Args('accountFromId', { type: () => Int }) accountFromId: number,
    @Args('accountToId', { type: () => Int }) accountToId: number,
    @Args('amount', { type: () => Float }) amount: number,
  ) {
    return this.transactionsService.transfer(
      accountFromId,
      accountToId,
      amount,
    );
  }
}
