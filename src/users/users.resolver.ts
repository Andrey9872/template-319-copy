import { Resolver, Query, Args } from '@nestjs/graphql';
import { UsersService } from './users.service.js';
import { User } from './users.types.js';

@Resolver()
export class UsersResolver {
  constructor(private readonly usersService: UsersService) {}

  @Query(() => User)
  user(@Args('name') name: string) {
    return this.usersService.getUserData(name);
  }
}
