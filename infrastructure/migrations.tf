resource "aws_ecs_task_definition" "migrations" {
  family                   = "${var.project}-migrations"
  requires_compatibilities = ["FARGATE"]
  network_mode             = "awsvpc"
  cpu                      = 512
  memory                   = 1024
  execution_role_arn       = aws_iam_role.execution.arn

  runtime_platform {
    cpu_architecture        = "ARM64"
    operating_system_family = "LINUX"
  }

  container_definitions = jsonencode([{
    name      = "flyway"
    image     = "${aws_ecr_repository.main["migrations"].repository_url}:${var.image_tag}"
    essential = true

    environment = [
      {
        name  = "FLYWAY_URL"
        value = "jdbc:postgresql://${aws_db_instance.main.endpoint}/${aws_db_instance.main.db_name}?sslmode=verify-full&sslrootcert=/flyway/certs/rds-us-east-1.pem"
      },
      {
        name  = "FLYWAY_USER"
        value = aws_db_instance.main.username
      },
    ]

    secrets = [{
      name      = "FLYWAY_PASSWORD"
      valueFrom = aws_secretsmanager_secret.main["database-password"].arn
    }]

    logConfiguration = {
      logDriver = "awslogs"
      options = {
        awslogs-group         = aws_cloudwatch_log_group.main["migrations"].name
        awslogs-region        = var.region
        awslogs-stream-prefix = "flyway"
      }
    }
  }])
}
