import { Request, Response, NextFunction, RequestHandler } from 'express';
import { ZodType } from 'zod';

// Middleware factory that validates req.body against the zod schema 
export const validateBody = <T>(schema: ZodType<T>): RequestHandler =>{
    return(req: Request, res: Response, next: NextFunction) => {
        const result = schema.safeParse(req.body);

        if(!result.success){
            res.status(400).json({
                error: 'Validation Error',
                details: result.error.issues,
            })
            return;
        }
        req.body = result.data;
        next();

    }
}