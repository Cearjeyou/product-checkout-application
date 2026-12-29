output "api_url" {
  description = "Public address of the API"
  value       = aws_ecs_express_gateway_service.api.ingress_paths[0].endpoint
}

output "repository_urls" {
  description = "Repositories the two images are pushed to"
  value       = { for name, repository in aws_ecr_repository.main : name => repository.repository_url }
}

output "migrations_network" {
  description = "Network configuration the migrations task runs with"
  value = jsonencode({
    awsvpcConfiguration = {
      subnets        = aws_subnet.public[*].id
      securityGroups = [aws_security_group.api.id]
      assignPublicIp = "ENABLED"
    }
  })
}
