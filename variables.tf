variable "aws_region" {
  description = "AWS region where resources will be created"
  type        = string
  default     = "ap-south-1"
}

variable "function_name" {
  description = "Name of the Lambda function"
  type        = string
  default     = "amazon-ses-webhook"
}

variable "webhook_url" {
  description = "Webhook URL to forward SES notifications"
  type        = string
  default     = ""
}

variable "environment" {
  description = "Environment name (dev, staging, prod)"
  type        = string
  default     = "dev"
}

variable "log_retention_days" {
  description = "CloudWatch log retention in days"
  type        = number
  default     = 14
}

variable "gmail_user" {
  description = "Gmail username for SMTP authentication"
  type        = string
  default     = ""
}

variable "gmail_app_password" {
  description = "Gmail App Password for SMTP authentication (create one in Google Account settings)"
  type        = string
  sensitive   = true
}

variable "webhook_token" {
  description = "Webhook token for authentication"
  type        = string
  sensitive   = true
}