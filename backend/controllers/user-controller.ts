import { Request, Response } from 'express';
import { z } from 'zod';
import { UserRepository } from '../repositories/user-repository.js';

const querySchema = z.object({
  role: z.string().optional()
});

export class UserController {
  constructor(private readonly userRepository = new UserRepository()) {}

  list = async (req: Request, res: Response) => {
    const query = querySchema.parse({
      role: req.query.role
    });

    const users = query.role
      ? await this.userRepository.findByRole(query.role)
      : await this.userRepository.listAll();

    res.json(users);
  };
}
