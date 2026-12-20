import { ObjectType, Field, Float, Int } from '@nestjs/graphql';

@ObjectType()
export class Transaction {
  @Field(() => Float)
  amount!: number;

  @Field(() => Date)
  createdAt!: Date;

  @Field(() => String)
  status!: string;
}

@ObjectType()
export class Account {
  @Field(() => Int)
  id!: number;

  @Field(() => String)
  currency!: string;

  @Field(() => Float)
  balance!: number;

  @Field(() => Float)
  available!: number;

  @Field(() => [Transaction])
  transactions!: Transaction[];
}

@ObjectType()
export class MonthlyStats {
  @Field(() => String)
  month!: string;

  @Field(() => Float)
  income!: number;

  @Field(() => Float)
  expense!: number;

  @Field(() => Int)
  count!: number;

  @Field(() => String)
  currency!: string;
}

@ObjectType()
export class User {
  @Field(() => String)
  name!: string;

  @Field(() => [Account])
  accounts!: Account[];

  @Field(() => [MonthlyStats])
  monthlyStats!: MonthlyStats[];
}
