import { MiddlewareConsumer, Module, NestModule } from "@nestjs/common";
import { APP_FILTER, APP_GUARD } from "@nestjs/core";
import { ApiController } from "./controllers";
import { PrismaService } from "./prisma.service";
import { CatalogService } from "./catalog.service";
import { ProductService } from "./product.service";
import { AuditService } from "./audit.service";
import { AuthGuard } from "./auth";
import { ApiExceptionFilter, RequestIdMiddleware } from "./common";

@Module({
  controllers: [ApiController],
  providers: [
    PrismaService,
    CatalogService,
    ProductService,
    AuditService,
    { provide: APP_GUARD, useClass: AuthGuard },
    { provide: APP_FILTER, useClass: ApiExceptionFilter },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(RequestIdMiddleware).forRoutes("*");
  }
}
