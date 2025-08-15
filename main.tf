terraform {
  required_version = ">= 1.0"
  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.0"
    }
    archive = {
      source  = "hashicorp/archive"
      version = "~> 2.4"
    }
  }
}

provider "aws" {
  region = var.aws_region
}

data "aws_caller_identity" "current" {}
data "aws_region" "current" {}

resource "null_resource" "build_lambda" {
  triggers = {
    src_hash = filebase64sha256("${path.module}/src/index.ts")
    package_hash = filebase64sha256("${path.module}/package.json")
    build_script_hash = "v2"
  }

  provisioner "local-exec" {
    command = <<-EOT
      npm install
      npm run build
      rm -rf deployment
      mkdir -p deployment
      cp -r lib/* deployment/
      cp package.json deployment/
      cd deployment
      npm install axios aws-lambda nodemailer --production --no-save
    EOT
  }
}

data "archive_file" "lambda_zip" {
  type        = "zip"
  output_path = "${path.module}/lambda-deployment.zip"
  source_dir  = "${path.module}/deployment"
  depends_on  = [null_resource.build_lambda]
}

# IAM role for Lambda function
resource "aws_iam_role" "lambda_role" {
  name = "${var.function_name}-execution-role"

  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Action = "sts:AssumeRole"
        Effect = "Allow"
        Principal = {
          Service = "lambda.amazonaws.com"
        }
      }
    ]
  })

  tags = {
    Name        = "${var.function_name}-execution-role"
    Environment = var.environment
    Project     = "amazon-ses-webhook"
  }
}

resource "aws_iam_role_policy_attachment" "lambda_basic" {
  role       = aws_iam_role.lambda_role.name
  policy_arn = "arn:aws:iam::aws:policy/service-role/AWSLambdaBasicExecutionRole"
}

resource "aws_iam_role_policy" "lambda_sns_policy" {
  name = "${var.function_name}-sns-policy"
  role = aws_iam_role.lambda_role.id

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Effect = "Allow"
        Action = [
          "sns:Subscribe",
          "sns:Unsubscribe",
          "logs:CreateLogGroup",
          "logs:CreateLogStream",
          "logs:PutLogEvents"
        ]
        Resource = "*"
      }
    ]
  })
}

resource "aws_lambda_function" "ses_webhook" {
  filename         = data.archive_file.lambda_zip.output_path
  function_name    = var.function_name
  role            = aws_iam_role.lambda_role.arn
  handler         = "index.handler"
  runtime         = "nodejs18.x"
  timeout         = 30
  memory_size     = 256
  source_code_hash = data.archive_file.lambda_zip.output_base64sha256

  environment {
    variables = {
      WEBHOOK_URL        = var.webhook_url
      NODE_ENV          = var.environment
      GMAIL_USER        = var.gmail_user
      GMAIL_APP_PASSWORD = var.gmail_app_password
      WEBHOOK_TOKEN     = var.webhook_token
    }
  }

  tags = {
    Name        = var.function_name
    Environment = var.environment
    Project     = "amazon-ses-webhook"
  }

  depends_on = [
    aws_iam_role_policy_attachment.lambda_basic,
    aws_cloudwatch_log_group.lambda_logs,
  ]
}

resource "aws_cloudwatch_log_group" "lambda_logs" {
  name              = "/aws/lambda/${var.function_name}"
  retention_in_days = var.log_retention_days

  tags = {
    Name        = "${var.function_name}-logs"
    Environment = var.environment
    Project     = "amazon-ses-webhook"
  }
}

resource "aws_sns_topic" "ses_notifications" {
  name = "${var.function_name}-ses-notifications"

  tags = {
    Name        = "${var.function_name}-ses-notifications"
    Environment = var.environment
    Project     = "amazon-ses-webhook"
  }
}

resource "aws_lambda_permission" "allow_sns" {
  statement_id  = "AllowExecutionFromSNS"
  action        = "lambda:InvokeFunction"
  function_name = aws_lambda_function.ses_webhook.function_name
  principal     = "sns.amazonaws.com"
  source_arn    = aws_sns_topic.ses_notifications.arn
}

resource "aws_sns_topic_subscription" "lambda_subscription" {
  topic_arn = aws_sns_topic.ses_notifications.arn
  protocol  = "lambda"
  endpoint  = aws_lambda_function.ses_webhook.arn
}
