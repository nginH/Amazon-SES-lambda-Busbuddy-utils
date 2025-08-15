import { SNSHandler } from 'aws-lambda';
import axios from 'axios';
import * as nodemailer from 'nodemailer';
import { SESMessage, SESReceiveMessage } from './types';


const createTransporter = () => {
    return nodemailer.createTransport({
        service: 'gmail',
        auth: {
            user: process.env.GMAIL_USER || '',
            pass: process.env.GMAIL_APP_PASSWORD || ''
        },
    });
};

const sendAutoReply = async (originalSender: string, originalSubject: string) => {
    const transporter = createTransporter();

    const mailOptions = {
        from: 'Harsh from BusBuddy <' + process.env.GMAIL_USER + '>',
        to: originalSender,
        subject: `Re: ${originalSubject}`,
        html: `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
                <h2 style="color: #333;">Thank you for reaching out!</h2>
                <p>Dear Sender,</p>
                <p>Thank you for your email. I have received your message and will get back to you as soon as possible.</p>
                <p>This is an automated response to acknowledge receipt of your email.</p>
                <br>
                <p>Best regards,<br>
                <strong>Harsh Anand</strong><br>
    ${process.env.GMAIL_USER}</p>
                <hr style="border: 1px solid #eee; margin: 20px 0;">
                <p style="font-size: 12px; color: #666;">
                    This is an automated message. Please do not reply to this email.
                </p>
            </div>
        `,
        text: `
Thank you for reaching out!

Dear Sender,

Thank you for your email. I have received your message and will get back to you as soon as possible.

This is an automated response to acknowledge receipt of your email.

Best regards,
Harsh Anand
${process.env.GMAIL_USER}

---
This is an automated message. Please do not reply to this email.
        `,
    };

    try {
        const info = await transporter.sendMail(mailOptions);
        console.log('Auto-reply sent successfully:', info.messageId);
        return info;
    } catch (error) {
        console.error('Error sending auto-reply:', error);
        throw error;
    }
};

const forwardEmailToMe = async (sesMessage: SESReceiveMessage) => {
    const transporter = createTransporter();

    const { mail, receipt } = sesMessage;
    const subject = mail.commonHeaders.subject || 'No Subject';
    const from = mail.commonHeaders.from?.[0] || mail.source;
    const to = mail.commonHeaders.to?.join(', ') || receipt.recipients.join(', ');
    const timestamp = mail.timestamp;

    const mailOptions = {
        from: process.env.GMAIL_USER,
        to: process.env.GMAIL_USER,
        subject: `[FORWARDED] ${subject}`,
        html: `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
                <div style="background-color: #f8f9fa; padding: 15px; border-left: 4px solid #007bff; margin-bottom: 20px;">
                    <h3 style="margin: 0; color: #007bff;">Email Forwarded from SES</h3>
                </div>
                
                <div style="background-color: #fff; border: 1px solid #dee2e6; border-radius: 5px; padding: 20px;">
                    <table style="width: 100%; border-collapse: collapse;">
                        <tr>
                            <td style="padding: 8px; border-bottom: 1px solid #eee; font-weight: bold; width: 100px;">From:</td>
                            <td style="padding: 8px; border-bottom: 1px solid #eee;">${from}</td>
                        </tr>
                        <tr>
                            <td style="padding: 8px; border-bottom: 1px solid #eee; font-weight: bold;">To:</td>
                            <td style="padding: 8px; border-bottom: 1px solid #eee;">${to}</td>
                        </tr>
                        <tr>
                            <td style="padding: 8px; border-bottom: 1px solid #eee; font-weight: bold;">Subject:</td>
                            <td style="padding: 8px; border-bottom: 1px solid #eee;">${subject}</td>
                        </tr>
                        <tr>
                            <td style="padding: 8px; border-bottom: 1px solid #eee; font-weight: bold;">Date:</td>
                            <td style="padding: 8px; border-bottom: 1px solid #eee;">${new Date(timestamp).toLocaleString()}</td>
                        </tr>
                        <tr>
                            <td style="padding: 8px; border-bottom: 1px solid #eee; font-weight: bold;">Message ID:</td>
                            <td style="padding: 8px; border-bottom: 1px solid #eee;">${mail.messageId}</td>
                        </tr>
                    </table>
                </div>
                
                <div style="margin-top: 20px; padding: 15px; background-color: #f8f9fa; border-radius: 5px;">
                    <p style="margin: 0; color: #6c757d; font-size: 14px;">
                        <strong>Note:</strong> This email was automatically forwarded from your SES configuration. 
                        An auto-reply has been sent to the original sender.
                    </p>
                </div>
            </div>
        `,
        text: `
EMAIL FORWARDED FROM SES
========================

From: ${from}
To: ${to}
Subject: ${subject}
Date: ${new Date(timestamp).toLocaleString()}
Message ID: ${mail.messageId}

---
Note: This email was automatically forwarded from your SES configuration. 
An auto-reply has been sent to the original sender.
        `,
    };

    try {
        const info = await transporter.sendMail(mailOptions);
        console.log('Email forwarded successfully:', info.messageId);
        return info;
    } catch (error) {
        console.error('Error forwarding email:', error);
        throw error;
    }
};

export const handler: SNSHandler = async (event) => {
    try {
        for (const record of event.Records) {
            const message: SESMessage = JSON.parse(record.Sns.Message);
            console.log('Received SES Notification:', JSON.stringify(message, null, 2));

            const eventType = message.notificationType;

            if (eventType === 'Receive') {
                const receiveMessage = message as SESReceiveMessage;
                const originalSender = receiveMessage.mail.source;
                const originalSubject = receiveMessage.mail.commonHeaders.subject || 'No Subject';

                console.log(`Processing incoming email from: ${originalSender}`);

                await sendAutoReply(originalSender, originalSubject);
                console.log(`Auto-reply sent to: ${originalSender}`);
                await forwardEmailToMe(receiveMessage);
                console.log(`Email forwarded to: ${process.env.GMAIL_USER}`);
            }

            const webhookUrl = process.env.WEBHOOK_URL;
            if (webhookUrl) {
                const payload = {
                    eventType,
                    message,
                    processedAt: new Date().toISOString()
                };

                const response = await axios.post(webhookUrl, payload, {
                    headers: {
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${process.env.WEBHOOK_TOKEN}`
                    }
                });

                console.log('Webhook sent. Response status:', response.status);
            }
        }
    } catch (error) {
        console.error('Error processing SES event:', error);
        throw error;
    }
};