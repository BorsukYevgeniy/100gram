'use client';

import { useEffect, useRef, useState } from 'react';
import {
	ChatMessage,
	ChatSummary,
	SavedMessageRecord,
} from './chat-types';
import {
	emptyMessageReactions,
	fetchPayload,
	getChatTitle,
	isChatMessage,
} from './chat-utils';

type MessageDetails =
	| { loading: true }
	| { loading: false; message: ChatMessage }
	| { loading: false; error: string };

type SavedMessagesPanelProps = {
	savedMessages: SavedMessageRecord[];
	chats: ChatSummary[];
	loading: boolean;
	hasMore: boolean;
	pendingMessageIds: Set<number>;
	onBack: () => void;
	onLoadMore: () => void;
	onOpenMessage: (message: ChatMessage) => void;
	onRemoveMessage: (messageId: number) => void;
};

export default function SavedMessagesPanel({
	savedMessages,
	chats,
	loading,
	hasMore,
	pendingMessageIds,
	onBack,
	onLoadMore,
	onOpenMessage,
	onRemoveMessage,
}: SavedMessagesPanelProps) {
	const [messageDetails, setMessageDetails] = useState(
		() => new Map<number, MessageDetails>(),
	);
	const requestedMessageIds = useRef(new Set<number>());

	useEffect(() => {
		for (const savedMessage of savedMessages) {
			if (requestedMessageIds.current.has(savedMessage.messageId)) continue;
			requestedMessageIds.current.add(savedMessage.messageId);
			setMessageDetails((current) => {
				const next = new Map(current);
				next.set(savedMessage.messageId, { loading: true });
				return next;
			});

			void fetchPayload(
				`/api/controller-api/messages/${savedMessage.messageId}`,
			)
				.then((payload) => {
					if (!isChatMessage(payload)) {
						throw new Error('Сервер повернув некоректне повідомлення.');
					}
					setMessageDetails((current) => {
						const next = new Map(current);
						next.set(savedMessage.messageId, {
							loading: false,
							message: {
								...payload,
								reactions: payload.reactions ?? emptyMessageReactions,
							},
						});
						return next;
					});
				})
				.catch((error: unknown) => {
					setMessageDetails((current) => {
						const next = new Map(current);
						next.set(savedMessage.messageId, {
							loading: false,
							error:
								error instanceof Error
									? error.message
									: 'Не вдалося завантажити повідомлення.',
						});
						return next;
					});
				});
		}
	}, [savedMessages]);

	return (
		<section
			className="messenger-conversation messenger-saved-view"
			aria-label="Збережені повідомлення"
		>
			<header className="messenger-conversation-heading">
				<button
					className="messenger-back"
					type="button"
					aria-label="До списку чатів"
					onClick={onBack}
				>
					←
				</button>
				<div className="messenger-chat-info">
					<h2>Збережені повідомлення</h2>
					<span>{savedMessages.length} повідомлень</span>
				</div>
			</header>
			<div className="messenger-saved-messages" aria-live="polite">
				{savedMessages.map((savedMessage) => {
					const details = messageDetails.get(savedMessage.messageId);
					const message =
						details && !details.loading && 'message' in details
							? details.message
							: null;
					const chat = message
						? chats.find((item) => item.id === message.chatId)
						: undefined;
					const preview = message
						? message.text || (message.files.length > 0 ? 'Вкладення' : 'Повідомлення')
						: details && !details.loading && 'error' in details
							? details.error
							: 'Завантаження повідомлення…';

					return (
						<article
							className="messenger-saved-message"
							key={savedMessage.messageId}
						>
							<button
								className="messenger-saved-message-content"
								type="button"
								disabled={!message}
								onClick={() => {
									if (message) onOpenMessage(message);
								}}
							>
								<strong>
									{chat
										? getChatTitle(chat)
										: message
											? `Чат #${message.chatId}`
											: `Повідомлення #${savedMessage.messageId}`}
								</strong>
								<span>{preview}</span>
								<time dateTime={savedMessage.savedAt}>
									Збережено{' '}
									{new Date(savedMessage.savedAt).toLocaleString('uk-UA', {
										dateStyle: 'short',
										timeStyle: 'short',
									})}
								</time>
							</button>
							<button
								className="messenger-saved-message-remove"
								type="button"
								aria-label={`Прибрати повідомлення #${savedMessage.messageId} зі збережених`}
								disabled={pendingMessageIds.has(savedMessage.messageId)}
								onClick={() => onRemoveMessage(savedMessage.messageId)}
							>
								Прибрати
							</button>
						</article>
					);
				})}
				{savedMessages.length === 0 && !loading && (
					<div className="messenger-no-messages">
						<span aria-hidden="true">☆</span>
						<p>Збережених повідомлень поки немає</p>
						<span>Додайте повідомлення через меню ⋮</span>
					</div>
				)}
				{loading && savedMessages.length === 0 && (
					<p className="messenger-saved-status">Завантаження…</p>
				)}
				{hasMore && (
					<button
						className="messenger-saved-load-more"
						type="button"
						disabled={loading}
						onClick={onLoadMore}
					>
						{loading ? 'Завантаження…' : 'Показати ще'}
					</button>
				)}
			</div>
		</section>
	);
}
