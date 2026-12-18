import { PaginationQueryDto } from '../../common/dto/pagination-query.dto.js';

// Teams only use the shared page, limit and search (by name).
export class QueryTeamsDto extends PaginationQueryDto {}