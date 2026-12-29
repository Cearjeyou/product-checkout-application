variable "project" {
  description = "Prefix of the name of every resource"
  type        = string
  default     = "shoes-star"
}

variable "region" {
  description = "AWS region of every resource"
  type        = string
  default     = "us-east-1"
}

variable "image_tag" {
  description = "Tag of the API and migrations images, the short hash of their commit"
  type        = string
}

variable "product_images_base_url" {
  description = "Address the product images are served from"
  type        = string
  default     = "https://d1uqpbuh9q42pi.cloudfront.net"
}

variable "payment_gateway_base_url" {
  description = "Base URL of the payment gateway API"
  type        = string
}

variable "payment_gateway_public_key" {
  description = "Public key of the payment gateway"
  type        = string
}
