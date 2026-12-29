locals {
  generated_secrets = toset(["database-password", "order-access-token-secret"])
  provided_secrets  = toset(["payment-gateway-private-key", "payment-gateway-integrity-secret"])
}

resource "aws_secretsmanager_secret" "main" {
  for_each = setunion(local.generated_secrets, local.provided_secrets)

  name                    = "${var.project}/${each.key}"
  recovery_window_in_days = 0
}

ephemeral "random_password" "generated" {
  for_each = local.generated_secrets

  length  = 48
  special = false
}

resource "aws_secretsmanager_secret_version" "generated" {
  for_each = local.generated_secrets

  secret_id                = aws_secretsmanager_secret.main[each.key].id
  secret_string_wo         = ephemeral.random_password.generated[each.key].result
  secret_string_wo_version = 1
}

ephemeral "aws_secretsmanager_secret_version" "database_password" {
  secret_id = aws_secretsmanager_secret_version.generated["database-password"].secret_id
}
