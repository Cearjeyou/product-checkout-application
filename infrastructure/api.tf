locals {
  api_port = 3000

  api_environment = {
    PORT                       = local.api_port
    TRUSTED_PROXIES            = 2
    DB_HOST                    = aws_db_instance.main.address
    DB_PORT                    = aws_db_instance.main.port
    DB_NAME                    = aws_db_instance.main.db_name
    DB_USER                    = aws_db_instance.main.username
    DB_SSL                     = true
    PRODUCT_IMAGES_BASE_URL    = var.product_images_base_url
    ORDER_EXPIRATION_MINUTES   = 15
    PAYMENT_GATEWAY_BASE_URL   = var.payment_gateway_base_url
    PAYMENT_GATEWAY_PUBLIC_KEY = var.payment_gateway_public_key
  }

  api_secrets = {
    DB_PASSWORD                      = "database-password"
    ORDER_ACCESS_TOKEN_SECRET        = "order-access-token-secret"
    PAYMENT_GATEWAY_PRIVATE_KEY      = "payment-gateway-private-key"
    PAYMENT_GATEWAY_INTEGRITY_SECRET = "payment-gateway-integrity-secret"
  }
}

resource "aws_ecs_cluster" "main" {
  name = var.project
}

resource "aws_cloudwatch_log_group" "main" {
  for_each = toset(["api", "migrations"])

  name              = "/${var.project}/${each.key}"
  retention_in_days = 7
}

resource "aws_ecs_express_gateway_service" "api" {
  service_name            = "${var.project}-api"
  cluster                 = aws_ecs_cluster.main.name
  execution_role_arn      = aws_iam_role.execution.arn
  infrastructure_role_arn = aws_iam_role.infrastructure.arn
  cpu                     = "256"
  memory                  = "512"
  cpu_architecture        = "ARM64"
  health_check_path       = "/health/live"
  wait_for_steady_state   = true

  primary_container {
    image          = "${aws_ecr_repository.main["api"].repository_url}:${var.image_tag}"
    container_port = local.api_port

    aws_logs_configuration {
      log_group         = aws_cloudwatch_log_group.main["api"].name
      log_stream_prefix = "api"
    }

    dynamic "environment" {
      for_each = local.api_environment

      content {
        name  = environment.key
        value = tostring(environment.value)
      }
    }

    dynamic "secret" {
      for_each = local.api_secrets

      content {
        name       = secret.key
        value_from = aws_secretsmanager_secret.main[secret.value].arn
      }
    }
  }

  network_configuration {
    subnets         = aws_subnet.public[*].id
    security_groups = [aws_security_group.api.id]
  }

  scaling_target {
    min_task_count            = 1
    max_task_count            = 1
    auto_scaling_metric       = "AVERAGE_CPU"
    auto_scaling_target_value = 60
  }

  depends_on = [
    aws_iam_role_policy.read_secrets,
    aws_iam_role_policy_attachment.execution,
    aws_iam_role_policy_attachment.infrastructure,
    aws_route_table_association.public,
    aws_secretsmanager_secret_version.generated,
  ]
}
