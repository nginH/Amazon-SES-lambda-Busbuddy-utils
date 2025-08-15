output "lambda_function_arn" {
  description = "ARN of the Lambda function"
  value       = aws_lambda_function.ses_webhook.arn
}

output "lambda_function_name" {
  description = "Name of the Lambda function"
  value       = aws_lambda_function.ses_webhook.function_name
}

output "sns_topic_arn" {
  description = "ARN of the SNS topic for SES notifications"
  value       = aws_sns_topic.ses_notifications.arn
}

output "iam_role_arn" {
  description = "ARN of the IAM role for Lambda"
  value       = aws_iam_role.lambda_role.arn
}

output "cloudwatch_log_group" {
  description = "CloudWatch log group name"
  value       = aws_cloudwatch_log_group.lambda_logs.name
}

output "aws_account_id" {
  description = "AWS Account ID"
  value       = data.aws_caller_identity.current.account_id
}

output "aws_region" {
  description = "AWS Region"
  value       = data.aws_region.current.name
}
