import { SavedMessage } from '../../../../generated/prisma/browser';
import { Paginated } from '../../../common/types';

export type PaginatedSavedMessage = Paginated<'savedMessages', SavedMessage>;
