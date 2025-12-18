import { Controller, Get, Post, Param, Body, Delete } from '@nestjs/common';
import { UsersService } from './user.service';
import { PostsService } from './post.service';
import { User, Post as PostModel } from './generated/prisma/client';

@Controller()
export class AppController {
  constructor(
    private readonly usersService: UsersService,
    private readonly postsService: PostsService
  ) {}

  @Get('/')
  getHello(): string {
    return 'Hello World';
  }

  @Get('user/:id')
  async getUser(@Param('id') id: string): Promise<User | null> {
    return this.usersService.user({ id: Number(id) });
  }

  @Post('user')
  async createUser(@Body() data: { email: string; name?: string }): Promise<User> {
    return this.usersService.createUser(data);
  }

  @Get('post/:id')
  async getPost(@Param('id') id: string): Promise<PostModel | null> {
    return this.postsService.post({ id: Number(id) });
  }

  @Post('post')
  async createPost(@Body() data: { title: string; content?: string; authorId: number }): Promise<PostModel> {
    return this.postsService.createPost({
      title: data.title,
      content: data.content,
      author: {
        connect: { id: data.authorId }
      }
    });
  }
}