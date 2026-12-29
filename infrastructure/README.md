# Infraestructura

La tienda, su API y su base de datos se despliegan en AWS, en la región `us-east-1`, con Terraform. La web y la API responden desde el mismo dominio de CloudFront: `/api/*` va a la API y el resto a la web.

| Archivo | Qué define |
|---|---|
| [versions.tf](versions.tf) | Versiones de Terraform y de sus proveedores, y el estado en S3 |
| [variables.tf](variables.tf) | Variables de la configuración |
| [network.tf](network.tf) | Red con dos subredes públicas para la API y dos privadas para la base de datos |
| [database.tf](database.tf) | PostgreSQL 18.7 en Amazon RDS, sin acceso desde internet |
| [secrets.tf](secrets.tf) | Los cuatro secretos de la API en AWS Secrets Manager |
| [registry.tf](registry.tf) | Repositorios de Amazon ECR para las imágenes de la API y de las migraciones |
| [permissions.tf](permissions.tf) | Roles de IAM de las tareas y de ECS |
| [api.tf](api.tf) | La API en Amazon ECS Express Mode, con su balanceador, su certificado y su URL |
| [migrations.tf](migrations.tf) | Tarea de ECS que aplica las migraciones y los datos iniciales con Flyway |
| [site.tf](site.tf) | Bucket privado con la web, la distribución de CloudFront que la sirve junto con la API y sus cabeceras de seguridad |
| [app-routes.js](app-routes.js) | Función de CloudFront que entrega `index.html` en las rutas de la app |
| [outputs.tf](outputs.tf) | URL de la tienda y de la API, y datos que usan los comandos de esta página |

El bucket con las imágenes de los productos y su distribución de CloudFront no están en esta configuración.

## Requisitos

- [Terraform](https://developer.hashicorp.com/terraform/install) 1.17.3
- [AWS CLI](https://docs.aws.amazon.com/cli/latest/userguide/getting-started-install.html) 2.32 o posterior, con la sesión iniciada con `aws login`
- Docker
- Node.js y pnpm, en las versiones de [frontend/README.md](../frontend/README.md#requisitos)

Los comandos son para Bash y se ejecutan en esta carpeta.

## Desplegar desde cero

1. Crear el bucket privado donde Terraform guarda su estado. Su nombre es único en todo AWS:

   ```bash
   STATE_BUCKET=<nombre-del-bucket>
   aws s3api create-bucket --bucket $STATE_BUCKET
   aws s3api put-bucket-versioning --bucket $STATE_BUCKET --versioning-configuration Status=Enabled
   terraform init -backend-config="bucket=$STATE_BUCKET"
   ```

2. Crear `terraform.tfvars` a partir del ejemplo. Git lo ignora. `image_tag` es el hash corto del commit que se despliega, `git rev-parse --short HEAD`, y las otras dos son la URL y la llave pública de la pasarela de pago:

   ```bash
   cp terraform.tfvars.example terraform.tfvars
   ```

3. Crear los repositorios de imágenes y los secretos:

   ```bash
   terraform apply -target=aws_ecr_repository.main -target=aws_secretsmanager_secret.main
   ```

4. Guardar en la consola de Secrets Manager, como texto sin formato, la llave privada de la pasarela en `shoes-star/payment-gateway-private-key` y su secreto de integridad en `shoes-star/payment-gateway-integrity-secret`. Terraform genera los otros dos.

5. [Construir y subir las imágenes](#construir-y-subir-las-imágenes).

6. Crear el resto:

   ```bash
   terraform apply
   ```

7. [Aplicar las migraciones y los datos iniciales](#aplicar-las-migraciones-y-los-datos-iniciales).

8. [Publicar la web](#publicar-la-web).

`terraform output site_url` muestra la dirección de la tienda. Swagger está en `/api/docs`.

## Desplegar otra versión

Construir y subir las imágenes, cambiar `image_tag` en `terraform.tfvars`, ejecutar `terraform apply`, aplicar las migraciones y publicar la web.

## Construir y subir las imágenes

```bash
TAG=$(git rev-parse --short HEAD)
REGISTRY=$(aws sts get-caller-identity --query Account --output text).dkr.ecr.us-east-1.amazonaws.com

aws ecr get-login-password | docker login --username AWS --password-stdin $REGISTRY
docker buildx build --platform linux/arm64 --provenance=false --build-context database=../database --tag $REGISTRY/shoes-star/api:$TAG --push ../backend
docker buildx build --platform linux/arm64 --provenance=false --tag $REGISTRY/shoes-star/migrations:$TAG --push ../database
```

## Aplicar las migraciones y los datos iniciales

La base de datos solo acepta conexiones desde la red de la API, así que Flyway corre dentro de AWS:

```bash
aws ecs run-task --cluster shoes-star --task-definition shoes-star-migrations --launch-type FARGATE --network-configuration "$(terraform output -raw migrations_network)"
aws logs tail /shoes-star/migrations --follow
```

## Publicar la web

```bash
SITE_BUCKET=$(terraform output -raw site_bucket)

pnpm --dir ../frontend install --frozen-lockfile
pnpm --dir ../frontend build
aws s3 sync ../frontend/dist/assets s3://$SITE_BUCKET/assets --cache-control "public, max-age=31536000, immutable"
aws s3 sync ../frontend/dist s3://$SITE_BUCKET --exclude "assets/*" --cache-control "no-cache"
```

Los archivos de `assets/` llevan en su nombre un hash de su contenido, así que el navegador los guarda un año. `index.html` se consulta en cada visita y apunta a los archivos de la versión publicada.

## Eliminar todo

```bash
terraform destroy
```

Borra también la base de datos, sin copia final, los secretos y la web publicada. El bucket del estado se conserva.
