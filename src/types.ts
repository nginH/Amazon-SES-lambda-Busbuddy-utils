interface SESMailHeaders {
    subject?: string;
    from?: string[];
    to?: string[];
    date?: string;
}

interface SESMail {
    timestamp: string;
    source: string;
    messageId: string;
    destination: string[];
    headersTruncated: boolean;
    headers: SESMailHeaders[];
    commonHeaders: {
        from: string[];
        to: string[];
        messageId: string;
        subject: string;
    };
}

interface SESReceipt {
    timestamp: string;
    processingTimeMillis: number;
    recipients: string[];
    spamVerdict: { status: string };
    virusVerdict: { status: string };
    spfVerdict: { status: string };
    dkimVerdict: { status: string };
    dmarcVerdict: { status: string };
    action: {
        type: string;
        topicArn: string;
    };
}

export interface SESReceiveMessage {
    notificationType: 'Receive';
    mail: SESMail;
    receipt: SESReceipt;
    content?: string;
}

interface SESBounceMessage {
    notificationType: 'Bounce';
    mail: SESMail;
    bounce: {
        feedbackId: string;
        bounceType: string;
        bounceSubType: string;
        bouncedRecipients: Array<{
            emailAddress: string;
            action?: string;
            status?: string;
            diagnosticCode?: string;
        }>;
        timestamp: string;
        remoteMtaIp?: string;
        reportingMTA?: string;
    };
}

interface SESComplaintMessage {
    notificationType: 'Complaint';
    mail: SESMail;
    complaint: {
        complainedRecipients: Array<{
            emailAddress: string;
        }>;
        timestamp: string;
        feedbackId: string;
        complaintSubType?: string;
    };
}

interface SESDeliveryMessage {
    notificationType: 'Delivery';
    mail: SESMail;
    delivery: {
        timestamp: string;
        processingTimeMillis: number;
        recipients: string[];
        smtpResponse: string;
        reportingMTA: string;
    };
}

export type SESMessage = SESReceiveMessage | SESBounceMessage | SESComplaintMessage | SESDeliveryMessage;